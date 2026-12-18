// Verifies that every literal t('key') used in src/ exists in both dictionaries
// and that English and Serbian define exactly the same keys.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync('src/lib/i18n/dictionaries.ts', 'utf8');
const enBlock = src.slice(src.indexOf('export const en'), src.indexOf('export type Dict'));
const srBlock = src.slice(src.indexOf('export const sr'), src.indexOf('export const dictionaries'));
const keysOf = (block) => new Set([...block.matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]));
const en = keysOf(enBlock);
const sr = keysOf(srBlock);

let problems = 0;
for (const k of en) if (!sr.has(k)) (console.error(`missing in sr: ${k}`), problems++);
for (const k of sr) if (!en.has(k)) (console.error(`missing in en: ${k}`), problems++);

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

const used = new Map();
for (const file of walk('src')) {
  if (file.endsWith('dictionaries.ts')) continue;
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\bt\(\s*(['"`])([^'"`$]+)\1/g)) used.set(m[2], file);
  // keys returned as error codes: 'err.xxx' / 'auth.invalid'
  for (const m of text.matchAll(/['"`]((?:err|auth)\.[A-Za-z]+)['"`]/g)) used.set(m[1], file);
}
// dynamic keys built from template strings
const dynamic = [
  ...['draft', 'ordered', 'confirmed', 'shipped', 'in_customs', 'received', 'cancelled', 'pending', 'delivered', 'preparing', 'in_transit', 'at_customs', 'cleared', 'paid', 'unpaid', 'partial', 'overdue', 'reported'].map((s) => `status.${s}`),
  ...['air_conditioner', 'television', 'refrigerator'].map((s) => `category.${s}`),
  ...['bank_transfer', 'cash', 'card', 'other'].map((s) => `method.${s}`),
  ...['admin', 'customer', 'supplier'].map((s) => `role.${s}`),
  ...['ordered', 'confirmed', 'shipped', 'in_customs', 'received', 'delivered', 'cancelled'].map((s) => `action.setStatus.${s}`),
];
for (const k of dynamic) used.set(k, 'dynamic');

for (const [k, file] of used) {
  if (!en.has(k)) (console.error(`undefined key "${k}" used in ${file}`), problems++);
}
console.log(`${en.size} keys (en), ${sr.size} keys (sr), ${used.size} used.`);
if (problems) process.exit(1);
console.log('i18n OK');
