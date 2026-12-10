import { type AmbassadorProfile, type Certificate } from '../types';
import { formatDateBR } from './date';
import { formatDuration, formatTotalHoursDecimal, sumCertHours } from './duration';
import { downloadPdf, SimplePdf, slugifyFileName, type TextStyle } from './simplePdf';

type Block = [text: string, style: TextStyle];

const BLUE: [number, number, number] = [26, 115, 232];
const GRAY: [number, number, number] = [95, 99, 104];
const DARK_GRAY: [number, number, number] = [60, 64, 67];

export function buildPortfolioPdf(profile: AmbassadorProfile, certificates: Certificate[]): SimplePdf {
  const pdf = new SimplePdf();
  const sorted = [...certificates].sort((a, b) => (a.issueDate < b.issueDate ? 1 : -1));
  const totalHoursLabel = formatTotalHoursDecimal(sumCertHours(certificates));

  pdf.text(profile.name || 'Portfólio', { size: 22, bold: true });
  const roleLine = [profile.role, profile.university].filter(Boolean).join(' • ');
  if (roleLine) pdf.text(roleLine, { size: 11, color: GRAY, spaceBefore: 2 });
  if (profile.bio) pdf.text(profile.bio, { size: 10, color: DARK_GRAY, spaceBefore: 6 });
  pdf.rule({ color: BLUE, width: 2.5, spaceBefore: 12, spaceAfter: 14 });

  pdf.text(
    `${certificates.length} certificado${certificates.length === 1 ? '' : 's'}   •   ${totalHoursLabel} de estudo`,
    { size: 12, bold: true, color: BLUE },
  );

  pdf.text('Certificados & Badges', { size: 15, bold: true, spaceBefore: 18 });
  pdf.space(6);

  if (sorted.length === 0) {
    pdf.text('Nenhum certificado cadastrado ainda.', { size: 11, color: GRAY, spaceBefore: 6 });
  }

  for (const cert of sorted) {
    const meta = [
      cert.issuer,
      cert.issueDate ? formatDateBR(cert.issueDate) : '',
      cert.hours || cert.minutes ? formatDuration(cert.hours, cert.minutes) : '',
      cert.category,
    ]
      .filter(Boolean)
      .join(' • ');
    const skills = cert.skills?.length ? cert.skills.map((s) => `#${s}`).join('  ') : '';

    const blocks: Block[] = [[cert.title, { size: 12, bold: true, spaceBefore: 8 }]];
    if (meta) blocks.push([meta, { size: 9, color: GRAY, spaceBefore: 2 }]);
    if (cert.description) blocks.push([cert.description, { size: 9.5, color: DARK_GRAY, spaceBefore: 4 }]);
    if (skills) blocks.push([skills, { size: 9, color: BLUE, spaceBefore: 4 }]);

    pdf.keepTogether(blocks.reduce((h, [text, style]) => h + pdf.measure(text, style), 0) + 16);
    for (const [text, style] of blocks) pdf.text(text, style);
    pdf.rule({ spaceBefore: 8, spaceAfter: 0 });
  }

  return pdf;
}

/** Gera e baixa o portfólio de certificados em PDF. */
export function exportPortfolioAsPdf(profile: AmbassadorProfile, certificates: Certificate[]): boolean {
  try {
    const pdf = buildPortfolioPdf(profile, certificates);
    const name = profile.name ? `portfolio-${slugifyFileName(profile.name)}` : 'portfolio';
    downloadPdf(pdf, name, `Portfólio — ${profile.name}`);
    return true;
  } catch (err) {
    console.error(err);
    return false;
  }
}
