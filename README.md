# Modroll Studio — website

Public site for [Modroll Studio](https://modroll.studio), a small independent studio
building tabletop-RPG-inspired Minecraft mods.

Static site: **React + SCSS + Vite**, served as Cloudflare Workers static assets,
plus a small Worker (`worker/`) that answers the Ask button at `/api/ask`.
Every push to `main` builds and deploys automatically: Cloudflare Workers Builds
(configured in the Cloudflare dashboard, not in this repo — no GitHub Action
deploys) runs `npm run build` then `npx wrangler deploy`, using `wrangler.jsonc`.
`npm run deploy` does the same from a local checkout, but needs Cloudflare
credentials first (`npx wrangler login`).

## Development

```
npm install
npm run dev      # local dev server
npm run build    # production build → dist/, with every page prerendered to its own HTML (scripts/prerender.js)
npm run preview  # serve the production build locally
npm test         # unit tests (node --test)
npm run test:e2e # build, then run the browser tests (first time: npx playwright install chromium)
npm run sync-docs -- <slug>   # copy a mod's docs from its release tag into src/docs/
```

## Tests

`npm run test:e2e` builds the site, serves `dist/` with `npx wrangler dev --local` the way
Cloudflare does (no login, and the AI binding stays off), and runs the Playwright tests in `e2e/` in
Chromium, once in a desktop window and once in a phone window. The tests answer `/api/ask`
themselves, so none reaches Workers AI. They check that:

- every page in the sitemap and every doc page loads with its canonical URL, one h1, its text (not "Loading…") and nothing wider than the screen
- the Mods menu, the cards, the wordmark, the Docs button, the docs sidebar and links in a doc's text move between pages without a full reload
- unknown URLs, an unknown doc among them, get the 404 page with a 404 status, and `public/_redirects` works
- every internal link and `#anchor` in the built pages points at something that exists, and every page they reach is in the sitemap the site serves (or is a copy of a page that is)
- the footer keeps the build's year when the visitor's clock is already in the next year
- the Ask button opens the panel and Escape closes it; Enter sends and Shift+Enter starts a new line; the request carries the page's mod and the last 6 turns; it shows a waiting message and can't send twice; answers link their sources, which open in the site and land on their heading; the limit, not found and failed request messages show; a question Ask can't answer can be sent to the studio; and on a phone the panel fits the screen

Any console error fails a test. If something is already serving port 8799, the
tests use it instead of building.

CI (`.github/workflows/ci.yml`) runs on every pull request and push to `dev` and
`main`: the unit tests, the build, `npx wrangler deploy --dry-run` (checks `wrangler.jsonc`,
deploys nothing), then the browser tests. When they fail, the HTML report is kept
as the `playwright-report` artifact for 7 days.

## The Ask assistant

The Ask button on every page answers players' questions from the mods' docs. The Worker in
`worker/` runs only for `/api/*`; every other URL is a static file. `scripts/build-docs.js`
splits the docs into sections (`dist/docs-chunks.json`), and every 30 minutes a cron embeds
the sections that changed with Workers AI into the Vectorize index `modroll-docs`, keeping
track of what it indexed in the KV namespace `STATE`. A question finds the closest
sections and a text model answers from them, linking each section it used. Questions are
never logged or stored. When Ask can't answer, the player can send that one question to the
studio: `/api/send-question` emails it, with the mod and the date, from ask@modroll.studio to
hello@modroll.studio, at most 3 a day per player. Sending needs modroll.studio onboarded for
sending in Cloudflare's Email Service and hello@modroll.studio verified as a destination
address. Each player gets 10 questions a minute and 20 a day; the daily count
is kept in `STATE` under a hash of the IP with a salt, and both expire when the UTC day ends.

To try it locally (needs `npx wrangler login`; uses the real Workers AI and the
separate `modroll-docs-dev` index, so the live index is never touched):

```
npm run build
npx wrangler dev --env dev --test-scheduled
curl "http://localhost:8787/__scheduled?cron=*/30+*+*+*+*"   # fill modroll-docs-dev after the docs change
```

Then open http://localhost:8787. `npm run dev` also works while `wrangler dev` runs: Vite
sends `/api` to port 8787.

## Structure

- `src/components/` — small presentational components (Button, Card, Grid,
  Navbar, ModMenu, Footer, Header, Section, Badge, TypingText, FadeInOnScroll,
  FloatingEmbers, Roadmap, DocsSidebar, AskWidget). Plain props and CSS modules, one folder each.
- `src/data/mods.js` — **the mod catalogue.** Adding a mod entry here (slug,
  copy, features, links) creates its nav entry, home card, and `/mods/:slug`
  page. Two manual steps remain: put the mod's icon image in `src/assets/`
  (imported at the top of mods.js), and add the page URL to
  `public/sitemap.xml`. Install links only show once `status` is `'Released'`;
  a link with `todo: true` renders as "coming soon" until its `href` goes live.
  `repo` (optional) adds a GitHub button to the page's contribute/contact block.
  `docs` (optional) lists the files from the repo's `docs/` folder shown on the site.
- `src/docs/<slug>/` — each released mod's docs, copied from its release tag by
  `npm run sync-docs -- <slug>`. Run it after changing a mod's `version` or `docs`;
  the build stops if they are out of date. Never edit these files by hand.
- `src/data/roadmap.js` — the "road ahead" timeline on the home page: one entry
  per milestone with `status` of `released`, `ongoing`, `next`, `planned`, 
  `paused` or `abandoned`.
- `src/pages/` — Home, the data-driven ModPage template, DocPage (`/mods/:slug/docs/:doc`),
  and the 404 page.
- `worker/` — the Worker behind `/api/ask` and the index sync. `tests/` — `npm test`.
- `src/styles/global.scss` — theme. All colors live as CSS custom properties in
  the `:root` block here — change a color once there and every component picks
  it up through `var(--color-…)`.

## Store pages

The CurseForge and Modrinth descriptions share one template. Their text lives in the studio's
private notes (`Store pages/<mod>/modrinth.md`), not in the mod repos; the images live here in
`public/store/`, so `https://modroll.studio/store/...` serves them to both sites.
