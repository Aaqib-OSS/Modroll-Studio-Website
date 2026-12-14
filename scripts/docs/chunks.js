import { createHash } from 'node:crypto';
import { Lexer } from 'marked';
import { headingMap } from './render.js';
import { docSlug, docUrl } from '../../src/data/doc-paths.js';

// bge-base reads at most 512 tokens. The estimate runs up to a fifth under the real count on these docs,
// and the section's heading line is embedded with the text.
export const MAX_TOKENS = 380;

export function estimateTokens(text) {
  return (text.match(/[a-z]+|\d|[^\sa-z\d]/gi) ?? []).reduce((count, piece) => count + Math.ceil(piece.length / 6), 0);
}

function fits(text) {
  return estimateTokens(text) <= MAX_TOKENS;
}

function pack(parts, separator, split) {
  const pieces = [];
  let current = '';
  for (const part of parts.flatMap((p) => (fits(p) ? [p] : split(p)))) {
    const joined = current ? current + separator + part : part;
    if (fits(joined)) {
      current = joined;
    } else {
      pieces.push(current);
      current = part;
    }
  }
  return current ? [...pieces, current] : pieces;
}

function hardSplit(line) {
  if (fits(line)) return [line];
  const space = line.lastIndexOf(' ', line.length / 2);
  const cut = space > 0 ? space : Math.floor(line.length / 2);
  return [...hardSplit(line.slice(0, cut)), ...hardSplit(line.slice(cut).trimStart())];
}

function splitSection(text) {
  if (fits(text)) return [text];
  return pack(text.split(/\n\s*\n/), '\n\n', (paragraph) => pack(paragraph.split('\n'), '\n', hardSplit));
}

export function chunkDoc(markdown, { slug, modName, file }) {
  const tokens = Lexer.lex(markdown);
  const headings = headingMap(tokens);
  const titleToken = tokens.find((token) => token.type === 'heading' && token.depth === 1);
  const title = titleToken ? headings.get(titleToken).text : docSlug(file);
  const base = docUrl(slug, file);

  const sections = [];
  for (const token of tokens) {
    if (token.type === 'heading') {
      const { text, id } = headings.get(token);
      sections.push({ section: text, url: token === titleToken ? base : `${base}#${id}`, heading: token.raw, body: '' });
    } else {
      if (sections.length === 0) sections.push({ section: title, url: base, heading: '', body: '' });
      sections.at(-1).body += token.raw;
    }
  }

  const chunks = [];
  for (const { section, url, heading, body } of sections) {
    if (!body.trim()) continue;
    for (const text of splitSection(`${heading}${body}`.trim())) {
      chunks.push({
        id: `${slug}/${docSlug(file)}/${chunks.length}`,
        mod: slug,
        modName,
        doc: docSlug(file),
        title,
        section,
        url,
        text,
        hash: createHash('sha256').update(`${url}\n${text}`).digest('hex'),
      });
    }
  }
  return chunks;
}
