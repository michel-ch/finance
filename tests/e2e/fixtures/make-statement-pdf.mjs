// Generates tests/e2e/fixtures/statement.pdf: a one-page, uncompressed, text-only
// PDF shaped like a French bank statement (date, label, debit column, credit
// column, running balance). Every cell is its own text object so pdf.js hands
// back one positioned item per cell, which is what real statements do.
//
//   node fixtures/make-statement-pdf.mjs      (from tests/)
//
// Deterministic: re-running produces a byte-identical file.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));

// [x, y, text]
const CELLS = [
  [40, 760, 'FINCH BANK - RELEVE DE COMPTE'],
  [40, 745, 'Compte courant 0001234567 - Septembre 2026'],
  [40, 725, 'Date'], [120, 725, 'Libelle'], [380, 725, 'Debit'], [440, 725, 'Credit'], [500, 725, 'Solde'],
  [40, 705, '01/09/2026'], [120, 705, 'SOLDE PRECEDENT'], [500, 705, '2 310,00'],
  [40, 690, '03/09/2026'], [120, 690, 'CB CARREFOUR MARKET PARIS'], [380, 690, '45,20'], [500, 690, '2 264,80'],
  [40, 675, '05/09/2026'], [120, 675, 'VIR SEPA EMPLOYEUR SALAIRE'], [440, 675, '3 200,00'], [500, 675, '5 464,80'],
  [40, 660, '07/09/2026'], [120, 660, 'PRLV SEPA NETFLIX.COM'], [380, 660, '17,99'], [500, 660, '5 446,81'],
  [40, 645, '12/09/2026'], [120, 645, 'CB AMAZON EU SARL'], [380, 645, '32,50'], [500, 645, '5 414,31'],
  [40, 630, '30/09/2026'], [120, 630, 'NOUVEAU SOLDE'], [500, 630, '5 414,31'],
  [40, 600, 'Page 1/1'],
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
objects.forEach((body, i) => {
  offsets.push(Buffer.byteLength(out, 'latin1'));
  out += `${i + 1} 0 obj\n${body}\nendobj\n`;
});
const xref = Buffer.byteLength(out, 'latin1');
out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
offsets.forEach(o => { out += String(o).padStart(10, '0') + ' 00000 n \n'; });
out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

const target = join(HERE, 'statement.pdf');
writeFileSync(target, out, 'latin1');
console.log('wrote', target, Buffer.byteLength(out, 'latin1'), 'bytes');
