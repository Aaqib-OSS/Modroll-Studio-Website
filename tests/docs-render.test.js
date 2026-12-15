import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headingIds, renderDoc } from '../scripts/docs/render.js';
import { docSlug, docUrl } from '../src/data/doc-paths.js';

const opts = { slug: 'checks', files: ['rests.md'], repo: 'https://github.com/modrollstudio/Checks', version: '0.2.4' };

test('doc paths', () => {
  assert.equal(docSlug('rests.md'), 'rests');
  assert.equal(docUrl('checks', 'rests.md'), '/mods/checks/docs/rests');
});

test('heading ids match GitHub', () => {
  const md = '# Scores\n## `rules.json` — the global ruleset\n## Config\n### Config\n';
  assert.deepEqual(headingIds(md).map((h) => h.id), ['scores', 'rulesjson--the-global-ruleset', 'config', 'config-1']);
  assert.deepEqual(headingIds(md)[1], { depth: 2, text: 'rules.json — the global ruleset', id: 'rulesjson--the-global-ruleset' });
});

test('title, description and html', () => {
  const doc = renderDoc('# Hit Dice and rests\n\nEvery player has a pool of **Hit Dice**.\n\n## Short rest\n\nSit.\n', opts);
  assert.equal(doc.title, 'Hit Dice and rests');
  assert.equal(doc.description, 'Every player has a pool of Hit Dice.');
  assert.ok(!doc.html.includes('<h1'));
  assert.ok(doc.html.includes('<h2 id="short-rest">'));
});

test('long descriptions are cut at a word', () => {
  const { description } = renderDoc(`# T\n\n${'word '.repeat(60)}\n`, opts);
  assert.ok(description.length <= 160);
  assert.ok(description.endsWith('word…'));
});

test('links', () => {
  const md = '# T\n\n[a](skills.md) [b](skills.md#passive-scores) [c](#short-rest) [d](design-decisions.md) [e](../examples/presets/lite.json) [f](https://example.com) [g](javascript:alert(1)) [h](mailto:hi@modroll.studio)\n';
  const { html } = renderDoc(md, { slug: 'checks', files: ['rests.md', 'skills.md'], repo: 'https://github.com/modrollstudio/Checks', version: '0.2.4' });
  assert.ok(html.includes('href="/mods/checks/docs/skills"'));
  assert.ok(html.includes('href="/mods/checks/docs/skills#passive-scores"'));
  assert.ok(html.includes('href="#short-rest"'));
  assert.ok(html.includes('href="https://github.com/modrollstudio/Checks/blob/v0.2.4/docs/design-decisions.md"'));
  assert.ok(html.includes('href="https://github.com/modrollstudio/Checks/blob/v0.2.4/examples/presets/lite.json"'));
  assert.ok(html.includes('href="https://example.com"'));
  assert.ok(html.includes('href="mailto:hi@modroll.studio"'));
  assert.ok(!html.includes('javascript:'));
});

test('GitHub links to a listed doc become site links', () => {
  const md = '# T\n\n[a](https://github.com/modrollstudio/Checks/blob/main/docs/skills.md#passive-scores) [b](https://github.com/ModrollStudio/checks/blob/v0.2.3/docs/skills.md) [c](https://github.com/modrollstudio/Checks/blob/main/docs/design-decisions.md) [d](https://github.com/modrollstudio/Critfall/blob/main/docs/skills.md)\n';
  const { html } = renderDoc(md, { slug: 'checks', files: ['rests.md', 'skills.md'], repo: 'https://github.com/modrollstudio/Checks', version: '0.2.4' });
  assert.ok(html.includes('href="/mods/checks/docs/skills#passive-scores"'));
  assert.ok(html.includes('href="/mods/checks/docs/skills"'));
  assert.ok(html.includes('href="https://github.com/modrollstudio/Checks/blob/main/docs/design-decisions.md"'));
  assert.ok(html.includes('href="https://github.com/modrollstudio/Critfall/blob/main/docs/skills.md"'));
});

test('tables and code blocks', () => {
  const { html } = renderDoc('# T\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n```json\n{}\n```\n', opts);
  assert.ok(html.includes('<table>'));
  assert.ok(html.includes('<pre><code'));
});
