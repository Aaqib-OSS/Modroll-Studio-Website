import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import Header from '../components/Header/Header.jsx';
import Button from '../components/Button/Button.jsx';
import Card from '../components/Card/Card.jsx';
import Grid from '../components/Grid/Grid.jsx';
import Badge from '../components/Badge/Badge.jsx';
import Section from '../components/Section/Section.jsx';
import FadeInOnScroll from '../components/FadeInOnScroll/FadeInOnScroll.jsx';
import FloatingEmbers from '../components/FloatingEmbers/FloatingEmbers.jsx';
import { getMod, isReleased, statusLabel } from '../data/mods.js';
import { modHead } from '../data/head.js';
import { hasDocs } from '../data/docs.js';
import NotFound from './NotFound.jsx';
import styles from './ModPage.module.scss';

// screenshots live in src/assets/screenshots/<mod slug>/
const allScreenshots = import.meta.glob('../assets/screenshots/*/*.{png,jpg,webp}', {
  eager: true,
  import: 'default',
});

export default function ModPage() {
  const { slug } = useParams();
  const mod = getMod(slug);

  useEffect(() => {
    if (mod) document.title = modHead(mod).title;
  }, [mod]);

  if (!mod) return <NotFound />;

  const links = mod.links ?? [];
  const liveLinks = links.filter((link) => !link.todo);
  const pendingLinks = links.filter((link) => link.todo);
  const released = isReleased(mod);
  const required = mod.requires && getMod(mod.requires.slug);
  const screenshots = Object.entries(allScreenshots).filter(([path]) =>
    path.includes(`/screenshots/${mod.slug}/`),
  );

  return (
    <>
      <Header
        className={styles.hero}
        art={<img className={styles.heroArt} src={mod.icon} alt="" width={128} height={128} />}
        eyebrow={required && `A ${required.name} add-on`}
        title={mod.name}
        subtitle={mod.tagline}
      >
        <FloatingEmbers />
        <div className={styles.badges}>
          <Badge tone="accent">{statusLabel(mod)}</Badge>
          {mod.loaders?.map((loader) => (
            <Badge key={loader}>{loader}</Badge>
          ))}
          {mod.mcVersion && <Badge>Minecraft {mod.mcVersion}</Badge>}
          {required && <Badge tone="accent">Requires {required.name}</Badge>}
        </div>
      </Header>

      <Section title={`What is ${mod.name}?`}>
        {mod.description.map((paragraph) => (
          <p key={paragraph} className={styles.paragraph}>
            {paragraph}
          </p>
        ))}
        {required && (
          <p className={styles.requires}>
            Requires <Link to={`/mods/${required.slug}`}>{required.name}</Link>
            {mod.requires.version && ` ${mod.requires.version} or newer`} — install both on the server and every
            client.
          </p>
        )}
      </Section>

      {mod.features?.length > 0 && (
        <Section width="xl" title="Key features">
          <Grid cols={3}>
            {mod.features.map((feature, i) => (
              <FadeInOnScroll key={feature.title} delay={(i % 3) * 90}>
                <Card variant="compact" title={feature.title} text={feature.text} />
              </FadeInOnScroll>
            ))}
          </Grid>
        </Section>
      )}

      <Section width="xl" title="Screenshots">
        {screenshots.length > 0 ? (
          <Grid cols={2}>
            {screenshots.map(([path, src], i) => (
              <FadeInOnScroll key={path} delay={(i % 2) * 90}>
                <a href={src} target="_blank" rel="noreferrer">
                  <img className={styles.screenshot} src={src} alt={path.split('/').pop().split('.')[0]} width={1920} height={1080} loading="lazy" />
                </a>
              </FadeInOnScroll>
            ))}
          </Grid>
        ) : (
          <p className={styles.note}>Screenshots coming soon.</p>
        )}
      </Section>

      {released && links.length > 0 && (
        <Section title={`Get ${mod.name}`}>
          <div className={styles.links}>
            {liveLinks.map((link) => (
              <Button key={link.label} href={link.href} target="_blank" rel="noreferrer">
                {link.label}
              </Button>
            ))}
            {pendingLinks.map((link) => (
              <Button key={link.label} variant="ghost" disabled title="Not yet live">
                {link.label} — coming soon
              </Button>
            ))}
            {hasDocs(mod) && (
              <Button variant="ghost" to={`/mods/${mod.slug}/docs`}>
                Docs
              </Button>
            )}
          </div>
        </Section>
      )}

      <Section title="Contribute & contact">
        <p className={styles.paragraph}>
          {!released && `${mod.name} is still in development. `}
          Missing something you want in {mod.name}? Feature requests are welcome —
          {mod.repo ? ' open an issue on GitHub or email us.' : ' email us.'}
        </p>
        <div className={styles.links}>
          {mod.repo && (
            <Button href={`${mod.repo}/issues/new`} target="_blank" rel="noopener noreferrer">
              Request a feature
              <span className="sr-only">Opens in new tab</span>
            </Button>
          )}
          <Button variant={mod.repo ? 'ghost' : 'primary'} href="mailto:hello@modroll.studio">
            hello@modroll.studio
          </Button>
        </div>
        <p className={styles.contact}>
          Have any questions? Email us at <a href="mailto:hello@modroll.studio">hello@modroll.studio</a>
          {mod.repo && (
            <>
              {' '}or{' '}
              <a href={`${mod.repo}/issues`} target="_blank" rel="noopener noreferrer">
                open an issue on GitHub
                <span className="sr-only">Opens in new tab</span>
              </a>
            </>
          )}
          .
        </p>
      </Section>
    </>
  );
}
