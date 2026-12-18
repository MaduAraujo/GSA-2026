import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ORIGINAL_ENV = { ...process.env };

type Result = { data: unknown; error: unknown };

function chain(result: Result) {
  const c: Record<string, unknown> = {
    then: (resolve: (r: Result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
    maybeSingle: vi.fn(() => Promise.resolve(result)),
  };
  for (const m of ['select', 'eq', 'order']) c[m] = vi.fn(() => c);
  return c;
}

function mockAdmin(tables: Record<string, Result>, createSignedUrl = vi.fn()) {
  const chains: Record<string, ReturnType<typeof chain>> = {};
  const ipHits = new Map<string, number>();
  const rpc = vi.fn(async (fn: string, args: { p_key: string; p_max_requests: number }) => {
    if (fn !== 'check_and_increment_ip_rate_limit') return { data: null, error: new Error(`unexpected rpc ${fn}`) };
    const count = (ipHits.get(args.p_key) ?? 0) + 1;
    ipHits.set(args.p_key, count);
    return { data: count <= args.p_max_requests, error: null };
  });
  vi.doMock('@supabase/supabase-js', () => ({
    createClient: () => ({
      from: (table: string) => (chains[table] = chain(tables[table] ?? { data: null, error: null })),
      storage: { from: () => ({ createSignedUrl }) },
      rpc,
    }),
  }));
  return { chains, createSignedUrl, rpc };
}

async function loadApp() {
  process.env.VITE_SUPABASE_URL = 'https://proj.supabase.co';
  process.env.VITE_SUPABASE_ANON_KEY = 'anon';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service';
  return (await import('../app')).app;
}

describe('GET /api/portfolio/:slug', () => {
  beforeEach(() => {
    vi.resetModules();
    process.env = { ...ORIGINAL_ENV };
  });

  afterEach(() => {
    vi.doUnmock('@supabase/supabase-js');
    process.env = { ...ORIGINAL_ENV };
  });

  it('returns 503 when the service role key is not configured', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = '';
    const { app } = await import('../app');
    const res = await request(app).get('/api/portfolio/ana-1234');
    expect(res.status).toBe(503);
  });

  it('returns 404 for malformed slugs without touching the database', async () => {
    const { chains } = mockAdmin({});
    const app = await loadApp();
    const res = await request(app).get('/api/portfolio/ana%20souza');
    expect(res.status).toBe(404);
    expect(chains.profiles).toBeUndefined();
  });

  it('returns 404 when no public profile has that slug', async () => {
    const { chains } = mockAdmin({ profiles: { data: null, error: null } });
    const app = await loadApp();
    const res = await request(app).get('/api/portfolio/ana-1234');
    expect(res.status).toBe(404);
    expect(chains.profiles!.eq).toHaveBeenCalledWith('public_slug', 'ana-1234');
    expect(chains.profiles!.eq).toHaveBeenCalledWith('is_public', true);
  });

  it('returns only identity, certificates and favorite badges with stable (non-expiring) badge URLs', async () => {
    const createSignedUrl = vi.fn();
    const { chains } = mockAdmin(
      {
        profiles: {
          data: { id: 'u1', name: 'Ana', role: 'Embaixadora', university: 'USP', avatar_url: null },
          error: null,
        },
        certificates: {
          data: [
            {
              id: 'c1',
              title: 'Cloud',
              issuer: 'Google',
              issue_date: '2026-01-01',
              description: 'd',
              hours: 2,
              minutes: null,
              credential_url: null,
            },
          ],
          error: null,
        },
        earned_badges: { data: [{ id: 'b1', file_name: 'b.png' }], error: null },
      },
      createSignedUrl,
    );
    const app = await loadApp();

    const res = await request(app).get('/api/portfolio/ana-1234');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      profile: { name: 'Ana', role: 'Embaixadora', university: 'USP', avatarUrl: '' },
      certificates: [
        { id: 'c1', title: 'Cloud', issuer: 'Google', issueDate: '2026-01-01', description: 'd', hours: 2 },
      ],
      badges: [{ id: 'b1', fileName: 'b.png', url: '/api/portfolio/ana-1234/badges/b1' }],
    });
    expect(chains.profiles!.select).toHaveBeenCalledWith('id, name, role, university, avatar_url');
    expect(chains.earned_badges!.eq).toHaveBeenCalledWith('is_favorite', true);
    expect(chains.certificates!.eq).toHaveBeenCalledWith('show_in_portfolio', true);
    expect(chains.earned_badges!.eq).toHaveBeenCalledWith('user_id', 'u1');
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it('redirects a badge URL to a freshly signed file URL on every request', async () => {
    let n = 0;
    const createSignedUrl = vi.fn(() =>
      Promise.resolve({ data: { signedUrl: `https://signed/b?v=${++n}` }, error: null }),
    );
    const { chains } = mockAdmin(
      {
        profiles: { data: { id: 'u1' }, error: null },
        earned_badges: { data: { file_path: 'u1/earned-badges/1-b.png' }, error: null },
      },
      createSignedUrl,
    );
    const app = await loadApp();

    const first = await request(app).get('/api/portfolio/ana-1234/badges/b1');
    expect(first.status).toBe(302);
    expect(first.headers.location).toBe('https://signed/b?v=1');
    expect(first.headers['cache-control']).toBe('no-store');
    const second = await request(app).get('/api/portfolio/ana-1234/badges/b1');
    expect(second.headers.location).toBe('https://signed/b?v=2');

    expect(createSignedUrl).toHaveBeenCalledWith('u1/earned-badges/1-b.png', 300);
    expect(chains.profiles!.eq).toHaveBeenCalledWith('is_public', true);
    expect(chains.earned_badges!.eq).toHaveBeenCalledWith('user_id', 'u1');
    expect(chains.earned_badges!.eq).toHaveBeenCalledWith('is_favorite', true);
  });

  it('returns 404 for a badge that is not featured or whose portfolio is private', async () => {
    const createSignedUrl = vi.fn();
    mockAdmin(
      { profiles: { data: { id: 'u1' }, error: null }, earned_badges: { data: null, error: null } },
      createSignedUrl,
    );
    const app = await loadApp();
    expect((await request(app).get('/api/portfolio/ana-1234/badges/b9')).status).toBe(404);
    expect(createSignedUrl).not.toHaveBeenCalled();
  });

  it('rate limits a single IP after 60 requests per minute', async () => {
    mockAdmin({ profiles: { data: null, error: null } });
    const app = await loadApp();
    for (let i = 0; i < 60; i++) {
      const ok = await request(app).get('/api/portfolio/ana-1234').set('x-real-ip', '203.0.113.7');
      expect(ok.status).toBe(404);
    }
    const blocked = await request(app).get('/api/portfolio/ana-1234').set('x-real-ip', '203.0.113.7');
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toBeDefined();

    const otherIp = await request(app).get('/api/portfolio/ana-1234').set('x-real-ip', '203.0.113.8');
    expect(otherIp.status).toBe(404);
  });

  it('uses the shared database counter and never sends the raw IP', async () => {
    const { rpc } = mockAdmin({ profiles: { data: null, error: null } });
    const app = await loadApp();
    await request(app).get('/api/portfolio/ana-1234').set('x-real-ip', '203.0.113.7');
    expect(rpc).toHaveBeenCalledWith(
      'check_and_increment_ip_rate_limit',
      expect.objectContaining({ p_window_seconds: 60, p_max_requests: 60 }),
    );
    const key = (rpc.mock.calls[0]?.[1] as { p_key: string }).p_key;
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain('203.0.113.7');
  });

  it('falls back to the in-memory limiter when the database counter fails', async () => {
    const { rpc } = mockAdmin({ profiles: { data: null, error: null } });
    rpc.mockResolvedValue({ data: null, error: new Error('db down') });
    const app = await loadApp();
    for (let i = 0; i < 60; i++) {
      expect((await request(app).get('/api/portfolio/ana-1234').set('x-real-ip', '203.0.113.9')).status).toBe(404);
    }
    expect((await request(app).get('/api/portfolio/ana-1234').set('x-real-ip', '203.0.113.9')).status).toBe(429);
  });
});
