const TEXT = {
  not_found: "I couldn't find that in our docs.",
  busy: "I'm busy right now. Try again in a minute.",
  limit: "You've asked a lot today. Try again tomorrow.",
  invalid: 'Keep your question under 500 characters.',
};

export const SEND_OFFER =
  "Should I send this question to the studio so we can add it to the docs? Only the question is sent, so we can't reply.";

const SEND_TEXT = {
  sent: 'Sent. Thanks!',
  limit: "You've sent a lot today. You can still email hello@modroll.studio.",
};

export function sendResultText(status) {
  return SEND_TEXT[status] ?? "Couldn't send it. You can email hello@modroll.studio.";
}

export function fallbackMessage(status, mod) {
  if (status === 'invalid') return { text: TEXT.invalid, links: [] };
  const links = [{ label: 'Email hello@modroll.studio', href: 'mailto:hello@modroll.studio' }];
  if (mod?.repo) links.push({ label: 'Open an issue on GitHub', href: `${mod.repo}/issues/new` });
  return { text: TEXT[status], links };
}

export function modFromPath(pathname, mods) {
  const slug = pathname.match(/^\/mods\/([^/]+)/)?.[1];
  return mods.find((mod) => mod.slug === slug) ?? null;
}
