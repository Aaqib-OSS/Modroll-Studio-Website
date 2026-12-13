import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { syncMod } from '../scripts/docs/sync.js';

const checks = { slug: 'checks', status: 'Released', version: '0.2.4', repo: 'https://github.com/modrollstudio/Checks', docs: [{ file: 'rests.md', group: 'Playing' }] };

function docsDir(files) {
  const dir = mkdtempSync(join(tmpdir(), 'docs-'));
  mkdirSync(join(dir, 'checks'));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, 'checks', name), text);
  return dir;
}

test('syncMod writes the files and manifest and removes stale ones', async () => {
  const dir = docsDir({ 'old.md': 'old' });
  const urls = [];
  const manifest = await syncMod(checks, { fetchText: async (url) => (urls.push(url), '# Rests\n'), dir, today: '2026-12-10' });
  assert.deepEqual(urls, ['https://raw.githubusercontent.com/modrollstudio/Checks/v0.2.4/docs/rests.md']);
  assert.deepEqual(manifest, { version: '0.2.4', repo: 'https://github.com/modrollstudio/Checks', files: ['rests.md'], synced: '2026-12-10' });
  assert.equal(readFileSync(join(dir, 'checks/rests.md'), 'utf8'), '# Rests\n');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'checks/manifest.json'), 'utf8')), manifest);
  assert.ok(!existsSync(join(dir, 'checks/old.md')));
});

test('syncMod changes nothing when a file is missing at the tag', async () => {
  const dir = docsDir({ 'rests.md': 'old' });
  await assert.rejects(syncMod(checks, { fetchText: async () => { throw new Error('404'); }, dir, today: '2026-12-10' }));
  assert.equal(readFileSync(join(dir, 'checks/rests.md'), 'utf8'), 'old');
  assert.ok(!existsSync(join(dir, 'checks/manifest.json')));
});

test('syncMod creates the mod folder on the first sync', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-'));
  await syncMod(checks, { fetchText: async () => '# Rests\n', dir, today: '2026-12-10' });
  assert.ok(existsSync(join(dir, 'checks/rests.md')));
});
