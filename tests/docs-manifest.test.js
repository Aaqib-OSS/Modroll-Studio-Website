import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { docsProblems, readManifests } from '../scripts/docs/manifest.js';

const mods = [
  { slug: 'checks', status: 'Released', version: '0.2.4', repo: 'https://github.com/modrollstudio/Checks', docs: [{ file: 'rests.md', group: 'Playing' }] },
  { slug: 'depths', status: 'Coming soon', docs: [{ file: 'traps.md', group: 'Playing' }] },
];

test('docsProblems', () => {
  assert.deepEqual(docsProblems(mods, {}), ['checks: docs not synced. Run npm run sync-docs -- checks']);
  assert.deepEqual(docsProblems(mods, { checks: { version: '0.2.3', files: ['rests.md'] } }),
    ['checks: docs are from 0.2.3 but mods.js says 0.2.4. Run npm run sync-docs -- checks']);
  assert.deepEqual(docsProblems(mods, { checks: { version: '0.2.4', files: ['skills.md'] } }),
    ['checks: the docs list changed since the last sync. Run npm run sync-docs -- checks']);
  assert.deepEqual(docsProblems(mods, { checks: { version: '0.2.4', files: ['rests.md'] } }), []);
});

test('readManifests reads every synced mod', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-'));
  mkdirSync(join(dir, 'checks'));
  writeFileSync(join(dir, 'checks/manifest.json'), JSON.stringify({ version: '0.2.4', files: ['rests.md'] }));
  mkdirSync(join(dir, 'empty'));
  assert.deepEqual(readManifests(dir), { checks: { version: '0.2.4', files: ['rests.md'] } });
  assert.deepEqual(readManifests(join(dir, 'missing')), {});
});
