import { posix } from 'node:path';
import { Lexer, Marked, Parser, TextRenderer, walkTokens } from 'marked';
import GithubSlugger from 'github-slugger';
import { docUrl } from '../../src/data/doc-paths.js';

const DESCRIPTION_LENGTH = 160;

export function plainText(tokens) {
  return new Parser().parseInline(tokens, new TextRenderer()).replace(/\s+/g, ' ').trim();
}

export function headingMap(tokens) {
  const slugger = new GithubSlugger();
  const map = new Map();
  walkTokens(tokens, (token) => {
    if (token.type !== 'heading') return;
    const text = plainText(token.tokens);
    map.set(token, { depth: token.depth, text, id: slugger.slug(text) });
  });
  return map;
}

export function headingIds(markdown) {
  return [...headingMap(Lexer.lex(markdown)).values()];
}

function shorten(text) {
  if (text.length <= DESCRIPTION_LENGTH) return text;
  const cut = text.slice(0, DESCRIPTION_LENGTH - 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

function rewriteHref(href, { slug, files, repo, version }) {
  const github = href.match(/^(https:\/\/github\.com\/[^/]+\/[^/]+)\/blob\/[^/]+\/docs\/([^#]+)(#.*)?$/i);
  if (github && github[1].toLowerCase() === repo.toLowerCase() && files.includes(github[2])) return docUrl(slug, github[2]) + (github[3] ?? '');
  const scheme = href.match(/^([a-z][a-z0-9+.-]*):/i);
  if (scheme && !/^(https?|mailto)$/i.test(scheme[1])) return '#';
  if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(href)) return href;
  const [path, hash] = href.split('#');
  const resolved = posix.normalize(posix.join('docs', path));
  if (resolved.startsWith('../')) return href;
  const anchor = hash ? `#${hash}` : '';
  const file = resolved.slice('docs/'.length);
  if (resolved.startsWith('docs/') && files.includes(file)) return docUrl(slug, file) + anchor;
  return `${repo}/blob/v${version}/${resolved}${anchor}`;
}

export function renderDoc(markdown, source) {
  const tokens = Lexer.lex(markdown);
  const headings = headingMap(tokens);
  const h1 = tokens.findIndex((token) => token.type === 'heading' && token.depth === 1);
  const title = h1 === -1 ? '' : headings.get(tokens[h1]).text;
  const paragraph = tokens.find((token) => token.type === 'paragraph');
  const description = paragraph ? shorten(plainText(paragraph.tokens)) : '';
  if (h1 !== -1) tokens.splice(h1, 1);

  const marked = new Marked({
    renderer: {
      heading(token) {
        const { depth, id } = headings.get(token);
        return `<h${depth} id="${id}">${this.parser.parseInline(token.tokens)}</h${depth}>\n`;
      },
      link(token) {
        token.href = rewriteHref(token.href, source);
        return false;
      },
    },
  });
  return { title, description, html: marked.parser(tokens) };
}
