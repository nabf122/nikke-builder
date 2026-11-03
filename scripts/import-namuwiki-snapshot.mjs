import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/import-namuwiki-snapshot.mjs <snapshot.json>');
const snapshot = JSON.parse(readFileSync(resolve(input), 'utf8'));
const db = join(root, 'data/nikkes.sqlite');
if (!existsSync(db)) throw new Error('Start the API server once to initialize the database.');
const bundled = join(root, 'node_modules/.local-tools/sqlite/sqlite3.exe');
const sqlite = existsSync(bundled) ? bundled : 'sqlite3';
const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;
const columns = ['name', 'rarity', 'manufacturer', 'classType', 'burst', 'burstCooldown', 'code', 'weapon', 'squadRole', 'skill1', 'skill2', 'burstSkill'];
const statements = snapshot.characters.map((character) => {
  for (const field of columns) {
    if (character[field] === undefined || character[field] === '') throw new Error(`Missing ${field}`);
  }
  // Existing entries may contain manual edits; only add missing characters.
  return `INSERT INTO nikkes (${columns.join(', ')}, favoriteItemAvailable, buffEffects, imageUrl, faceImageUrl, fullImageUrl)
    SELECT ${columns.map((field) => quote(character[field])).join(', ')}, 0, '[]', '', '', ''
    WHERE NOT EXISTS (SELECT 1 FROM nikkes WHERE name = ${quote(character.name)});`;
});
const backup = join(root, `data/nikkes.before-namuwiki-${Date.now()}.sqlite`);
copyFileSync(db, backup);
execFileSync(sqlite, ['-bail', db], { input: `BEGIN IMMEDIATE;\n${statements.join('\n')}\nCOMMIT;`, encoding: 'utf8' });
const rows = execFileSync(sqlite, ['-json', db], {
  input: `SELECT id, name, rarity, manufacturer, classType, burst, burstCooldown, code, weapon FROM nikkes WHERE name IN (${snapshot.characters.map((c) => quote(c.name)).join(',')});`,
  encoding: 'utf8',
});
console.log(`Backup: ${backup}`);
console.log(rows);
