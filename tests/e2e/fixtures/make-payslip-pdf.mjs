// Generates tests/e2e/fixtures/payslip.pdf: a one-page, uncompressed, text-only PDF
// shaped like a French bulletin de paie, with the labelled totals the parser
// looks for. Deterministic; re-running produces a byte-identical file.
//
//   node fixtures/make-payslip-pdf.mjs      (from tests/)

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));

const CELLS = [
  [40, 780, 'BULLETIN DE PAIE'],
  [40, 762, 'Employeur : FINCH ENERGIE SA'],
  [40, 748, 'Periode du 01/09/2026 au 30/09/2026'],
  [40, 734, 'M MICHEL CHEN - Ingenieur'],
  [40, 700, 'Salaire de base'], [300, 700, '151,67 h'], [480, 700, '2 300,00'],
  [40, 686, 'Prime de performance'], [480, 686, '100,00'],
  [40, 666, 'SALAIRE BRUT'], [480, 666, '2 400,00'],
  [40, 646, 'Securite sociale'], [480, 646, '168,00'],
  [40, 632, 'Retraite complementaire'], [480, 632, '96,00'],
  [40, 618, 'CSG / CRDS'], [480, 618, '276,00'],
  [40, 598, 'TOTAL DES COTISATIONS ET CONTRIBUTIONS SALARIALES'], [480, 598, '540,00'],
  [40, 578, 'TOTAL COTISATIONS PATRONALES'], [480, 578, '1 020,33'],
  [40, 558, 'NET IMPOSABLE'], [480, 558, '1 860,00'],
  [40, 538, 'NET A PAYER AVANT IMPOT SUR LE REVENU'], [480, 538, '1 860,00'],
  [40, 518, 'PRELEVEMENT A LA SOURCE'], [300, 518, '2,58 %'], [480, 518, '48,00'],
  [40, 490, 'NET A PAYER'], [480, 490, '1 812,00'],
  [40, 470, 'Paye le 28/09/2026 par virement'],
];

function esc(s) { return s.replace(/[\\()]/g, m => '\\' + m); }
const content = CELLS.map(([x, y, t]) => `BT /F1 10 Tf ${x} ${y} Td (${esc(t)}) Tj ET`).join('\n');
const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
];
let out = '%PDF-1.4\n';
const offsets = [];
objects.forEach((body, i) => { offsets.push(Buffer.byteLength(out, 'latin1')); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
const xref = Buffer.byteLength(out, 'latin1');
out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
offsets.forEach(o => { out += String(o).padStart(10, '0') + ' 00000 n \n'; });
out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
const target = join(HERE, 'payslip.pdf');
writeFileSync(target, out, 'latin1');
console.log('wrote', target, Buffer.byteLength(out, 'latin1'), 'bytes');
