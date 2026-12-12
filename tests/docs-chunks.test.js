import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkDoc, estimateTokens, MAX_TOKENS } from '../scripts/docs/chunks.js';
import { renderDoc } from '../scripts/docs/render.js';

const md = '# Hit Dice and rests\n\nEvery player has a pool.\n\n## Short rest\n\nUse a lit campfire.\n\n## Config\n\n## Config\n\nSecond config.\n';
const source = { slug: 'checks', modName: 'Checks', file: 'rests.md' };
const chunks = chunkDoc(md, source);

test('sections, ids and urls', () => {
  assert.deepEqual(chunks.map((c) => c.url), ['/mods/checks/docs/rests', '/mods/checks/docs/rests#short-rest', '/mods/checks/docs/rests#config-1']);
  assert.deepEqual(chunks.map((c) => c.id), ['checks/rests/0', 'checks/rests/1', 'checks/rests/2']);
  assert.equal(chunks[0].section, 'Hit Dice and rests');
  assert.equal(chunks[1].section, 'Short rest');
  assert.equal(chunks[1].title, 'Hit Dice and rests');
  assert.equal(chunks[1].mod, 'checks');
  assert.equal(chunks[1].modName, 'Checks');
  assert.equal(chunks[1].doc, 'rests');
  assert.ok(chunks[1].text.includes('Use a lit campfire.'));
  assert.ok(!chunks[1].text.includes('Second config.'));
});

test('chunk anchors match the rendered page', () => {
  const { html } = renderDoc(md, { slug: 'checks', files: ['rests.md'], repo: 'https://github.com/modrollstudio/Checks', version: '0.2.4' });
  for (const chunk of chunks.filter((c) => c.url.includes('#'))) {
    assert.ok(html.includes(`id="${chunk.url.split('#')[1]}"`), chunk.url);
  }
});

test('long sections split', () => {
  const long = '# T\n\n## Big\n\n' + Array.from({ length: 30 }, (_, i) => `Paragraph ${i} ${'word '.repeat(20)}`).join('\n\n');
  const pieces = chunkDoc(long, { slug: 'checks', modName: 'Checks', file: 'big.md' });
  assert.ok(pieces.length > 1);
  assert.ok(pieces.every((c) => estimateTokens(c.text) <= MAX_TOKENS && c.url === '/mods/checks/docs/big#big'));
  assert.ok(pieces.map((c) => c.text).join('\n\n').includes('Paragraph 29'));
});

test('a single line longer than a chunk is cut hard', () => {
  const pieces = chunkDoc(`# T\n\n## Wide\n\n${'x'.repeat(4000)}\n`, { slug: 'checks', modName: 'Checks', file: 'wide.md' });
  assert.ok(pieces.length > 1);
  assert.ok(pieces.every((c) => estimateTokens(c.text) <= MAX_TOKENS));
  assert.equal(pieces.map((c) => c.text).join('').match(/x/g).length, 4000);
});

test('estimateTokens counts word pieces, digits and punctuation', () => {
  assert.equal(estimateTokens('Hello, world! unaffable 20'), 8);
});

test('dense sections split by tokens, not characters', () => {
  const json = Array.from({ length: 60 }, (_, i) => `  "k${i}": [1, 2, 3, 4],`).join('\n');
  assert.ok(json.length < 1800);
  const pieces = chunkDoc(`# T\n\n## Data\n\n\`\`\`json\n${json}\n\`\`\`\n`, { slug: 'checks', modName: 'Checks', file: 'data.md' });
  assert.ok(pieces.length > 1);
  assert.ok(pieces.every((c) => estimateTokens(c.text) <= MAX_TOKENS));
});

test('hash follows the text', () => {
  const again = chunkDoc(md.replace('campfire', 'fire'), source);
  assert.equal(again[0].hash, chunks[0].hash);
  assert.notEqual(again[1].hash, chunks[1].hash);
  assert.match(chunks[0].hash, /^[0-9a-f]{64}$/);
});
