#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Drizzle schema generator (Wave 8U).
 *
 * `database/schema.sql` is the SINGLE SOURCE OF TRUTH for the PostgreSQL
 * schema (it is what Docker applies via docker-entrypoint-initdb.d).
 * This script regenerates `server/core/schema.pg.mjs` (the Drizzle mirror used
 * by pg-store.mjs) from it, so the two can never drift:
 *
 *   node scripts/generate-pg-schema.mjs
 *
 * Mirrored: tables, columns + types, PRIMARY KEY, NOT NULL, UNIQUE,
 * DEFAULT now()/booleans/strings (numeric defaults skipped — see header).
 * SQL-only (by design, live in schema.sql): FOREIGN KEYs, CHECKs, indexes,
 * RLS policies, gen_random_uuid()::text id defaults.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function camel(snake) {
  return snake.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
}

const RESERVED = new Set(['default', 'class', 'function', 'var', 'let', 'const', 'return', 'new', 'delete', 'in', 'of', 'typeof', 'yield', 'await', 'static', 'get', 'set']);
function propName(column) {
  let p = camel(column);
  if (/^[0-9]/.test(p)) p = `c_${p}`;
  if (RESERVED.has(p)) p = `${p}Col`;
  return p;
}

function splitTopLevel(body) {
  const items = [];
  let depth = 0;
  let inStr = false;
  let cur = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (inStr) {
      cur += ch;
      if (ch === "'") {
        if (body[i + 1] === "'") { cur += body[++i]; } else { inStr = false; }
      }
      continue;
    }
    if (ch === "'") { inStr = true; cur += ch; continue; }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { items.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) items.push(cur.trim());
  return items;
}

function parseTables(sqlText) {
  const tables = [];
  const re = /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?"?(\w+)"?\s*\(/g;
  let m;
  while ((m = re.exec(sqlText)) !== null) {
    const tableName = m[1];
    let i = re.lastIndex; // just after '('
    let depth = 1;
    let inStr = false;
    const start = i;
    while (i < sqlText.length && depth > 0) {
      const ch = sqlText[i];
      if (inStr) {
        if (ch === "'") {
          if (sqlText[i + 1] === "'") i++;
          else inStr = false;
        }
      } else if (ch === "'") inStr = true;
      else if (ch === '(') depth++;
      else if (ch === ')') depth--;
      i++;
    }
    const body = sqlText.slice(start, i - 1);
    tables.push({ name: tableName, items: splitTopLevel(body) });
  }
  return tables;
}

function columnDrizzle(name, rest) {
  const upper = rest.toUpperCase();
  let expr;
  let mt;
  if ((mt = upper.match(/^TEXT\b/))) expr = `text('${name}')`;
  else if ((mt = upper.match(/^INTEGER\b/))) expr = `integer('${name}')`;
  else if ((mt = upper.match(/^BOOLEAN\b/))) expr = `boolean('${name}')`;
  else if ((mt = upper.match(/^NUMERIC\((\d+)\s*,\s*(\d+)\)/))) expr = `numeric('${name}', { precision: ${mt[1]}, scale: ${mt[2]} })`;
  else if ((mt = upper.match(/^TIMESTAMPTZ\b/))) expr = `timestamp('${name}', { withTimezone: true })`;
  else if ((mt = upper.match(/^TIMESTAMP\b/))) expr = `timestamp('${name}')`;
  else if ((mt = upper.match(/^JSONB\b/))) expr = `jsonb('${name}')`;
  else if ((mt = upper.match(/^DATE\b/))) expr = `date('${name}')`;
  else if ((mt = upper.match(/^VARCHAR\((\d+)\)/))) expr = `varchar('${name}', { length: ${mt[1]} })`;
  else expr = `text('${name}') /* TODO: unmapped SQL type "${rest.split(/\s+/)[0]}" */`;

  if (/\bPRIMARY KEY\b/.test(upper)) expr += '.primaryKey()';
  if (/\bNOT NULL\b/.test(upper)) expr += '.notNull()';
  if (/\bUNIQUE\b/.test(upper) && !/\bPRIMARY KEY\b/.test(upper)) expr += '.unique()';

  const def = rest.match(/DEFAULT\s+(NOW\(\)|gen_random_uuid\(\)::text|(true|false)|(-?\d+(?:\.\d+)?)|'((?:[^']|'')*)')/i);
  if (def) {
    const d = def[1];
    if (/^NOW\(\)$/i.test(d) && /TIMESTAMP/.test(upper)) expr += '.defaultNow()';
    else if (/^(true|false)$/i.test(d)) expr += `.default(${d.toLowerCase()})`;
    else if (/^-?\d/.test(d) && upper.startsWith('INTEGER')) expr += `.default(${d})`;
    else if (def[5] !== undefined && upper.startsWith('TEXT')) expr += `.default('${def[5].replace(/'/g, "\\'")}')`;
    // gen_random_uuid()::text and numeric defaults stay SQL-side (see header).
  }
  return expr;
}

export function generatePgSchema(sqlText) {
  const tables = parseTables(sqlText);
  const usedTypes = new Set();
  const blocks = [];
  for (const t of tables) {
    const exportName = propName(t.name);
    const lines = [];
    for (const item of t.items) {
      if (/^(PRIMARY KEY|FOREIGN KEY|UNIQUE|CHECK|CONSTRAINT|REFERENCES)\b/i.test(item)) continue;
      const cm = item.match(/^"?(\w+)"?\s+([\s\S]+)$/);
      if (!cm) continue;
      const [, colName, rest] = cm;
      const expr = columnDrizzle(colName, rest);
      for (const fn of ['text', 'integer', 'boolean', 'numeric', 'timestamp', 'date', 'jsonb', 'varchar']) {
        if (expr.includes(`${fn}(`)) usedTypes.add(fn);
      }
      lines.push(`  ${propName(colName)}: ${expr},`);
    }
    blocks.push(`export const ${exportName} = pgTable('${t.name}', {\n${lines.join('\n')}\n});`);
  }
  const typeList = ['text', 'boolean', 'integer', 'numeric', 'timestamp', 'date', 'jsonb', 'varchar'].filter((t) => usedTypes.has(t));
  const header = [
    '/**',
    ' * EL GOLEA CLOUD — Drizzle PostgreSQL schema. GENERATED FILE — DO NOT EDIT.',
    ' *',
    ' * Source of truth: database/schema.sql (applied by Docker initdb).',
    ' * Regenerate with: node scripts/generate-pg-schema.mjs',
    ' * Mirrored: tables, columns/types, PRIMARY KEY, NOT NULL, UNIQUE.',
    ' * SQL-only by design: FOREIGN KEYs, CHECKs, indexes, RLS policies,',
    ' * gen_random_uuid()::text id defaults, numeric defaults.',
    ' */',
    `import { pgTable${typeList.length ? `, ${typeList.join(', ')}` : ''} } from 'drizzle-orm/pg-core';`,
    '',
  ].join('\n');
  return `${header}\n${blocks.join('\n\n')}\n`;
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const sqlText = readFileSync(join(ROOT, 'database/schema.sql'), 'utf-8');
  const generated = generatePgSchema(sqlText);
  const outPath = join(ROOT, 'server/core/schema.pg.mjs');
  writeFileSync(outPath, generated, 'utf-8');
  console.log(`Wrote ${outPath} (${generated.length} bytes, ${parseTables(sqlText).length} tables)`);
}
