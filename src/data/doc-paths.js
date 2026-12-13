export function docSlug(file) {
  return file.replace(/\.md$/, '');
}

export function docUrl(slug, file) {
  return `/mods/${slug}/docs/${docSlug(file)}`;
}
