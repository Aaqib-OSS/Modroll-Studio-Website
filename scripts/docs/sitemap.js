export function addSitemapUrls(xml, urls) {
  const end = xml.lastIndexOf('</urlset>');
  if (end === -1) throw new Error('sitemap.xml has no </urlset>');
  const blocks = urls
    .map(({ loc, lastmod }) => `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>\n`)
    .join('');
  return xml.slice(0, end) + blocks + xml.slice(end);
}
