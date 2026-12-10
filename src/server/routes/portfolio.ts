import { Router } from 'express';
import { PUBLIC_SLUG_PATTERN, type PublicPortfolio } from '../../shared/publicPortfolio.js';
import { adminClient } from '../config.js';
import { HttpError, ipRateLimit } from '../http.js';

const USER_FILES_BUCKET = 'user-files';
/** Validade da URL assinada gerada a cada acesso ao badge — o link público em si nunca expira. */
const BADGE_SIGNED_URL_TTL_SECONDS = 5 * 60;
const BADGE_ID_PATTERN = /^[0-9a-f-]{1,64}$/i;

/** Endereço estável do badge: cada acesso gera uma URL assinada nova, então nunca expira. */
export const publicBadgePath = (slug: string, badgeId: string) =>
  `/api/portfolio/${encodeURIComponent(slug)}/badges/${encodeURIComponent(badgeId)}`;

function requireAdmin() {
  if (!adminClient) {
    throw new HttpError(503, 'Portfólio público indisponível (SUPABASE_SERVICE_ROLE_KEY ausente).');
  }
  return adminClient;
}

function parseSlug(raw: string): string {
  const slug = raw.toLowerCase();
  if (slug.length > 100 || !PUBLIC_SLUG_PATTERN.test(slug)) {
    throw new HttpError(404, 'Portfólio não encontrado.');
  }
  return slug;
}

export const portfolioRouter = Router();

portfolioRouter.use(ipRateLimit({ windowMs: 60_000, max: 60 }));

portfolioRouter.get('/:slug', async (req, res) => {
  const admin = requireAdmin();
  const slug = parseSlug(req.params.slug);

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, name, role, university, avatar_url')
    .eq('public_slug', slug)
    .eq('is_public', true)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile) throw new HttpError(404, 'Portfólio não encontrado.');

  const [certificates, badges] = await Promise.all([
    admin
      .from('certificates')
      .select('id, title, issuer, issue_date, description, hours, minutes, credential_url')
      .eq('user_id', profile.id)
      .eq('show_in_portfolio', true)
      .order('issue_date', { ascending: false }),
    admin
      .from('earned_badges')
      .select('id, file_name')
      .eq('user_id', profile.id)
      .eq('is_favorite', true)
      .order('created_at', { ascending: true }),
  ]);
  if (certificates.error) throw certificates.error;
  if (badges.error) throw badges.error;

  const body: PublicPortfolio = {
    profile: {
      name: profile.name ?? '',
      role: profile.role ?? '',
      university: profile.university ?? '',
      avatarUrl: profile.avatar_url ?? '',
    },
    certificates: (certificates.data ?? []).map((c) => ({
      id: c.id,
      title: c.title,
      issuer: c.issuer,
      issueDate: c.issue_date,
      description: c.description,
      hours: c.hours ?? undefined,
      minutes: c.minutes ?? undefined,
      credentialUrl: c.credential_url ?? undefined,
    })),
    badges: (badges.data ?? []).map((b) => ({ id: b.id, fileName: b.file_name, url: publicBadgePath(slug, b.id) })),
  };

  res.set('Cache-Control', 'no-store');
  res.json(body);
});

portfolioRouter.get('/:slug/badges/:badgeId', async (req, res) => {
  const admin = requireAdmin();
  const slug = parseSlug(req.params.slug);
  const { badgeId } = req.params;
  if (!BADGE_ID_PATTERN.test(badgeId)) throw new HttpError(404, 'Badge não encontrado.');

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id')
    .eq('public_slug', slug)
    .eq('is_public', true)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile) throw new HttpError(404, 'Badge não encontrado.');

  const { data: badge, error: badgeError } = await admin
    .from('earned_badges')
    .select('file_path')
    .eq('id', badgeId)
    .eq('user_id', profile.id)
    .eq('is_favorite', true)
    .maybeSingle();
  if (badgeError) throw badgeError;
  if (!badge) throw new HttpError(404, 'Badge não encontrado.');

  const { data, error } = await admin.storage
    .from(USER_FILES_BUCKET)
    .createSignedUrl(badge.file_path, BADGE_SIGNED_URL_TTL_SECONDS);
  if (error) throw error;
  if (!data?.signedUrl) throw new HttpError(404, 'Badge não encontrado.');

  res.set('Cache-Control', 'no-store');
  res.redirect(302, data.signedUrl);
});
