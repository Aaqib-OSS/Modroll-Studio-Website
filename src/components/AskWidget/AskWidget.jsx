import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import mods from '../../data/mods.js';
import { askQuestion } from './ask.js';
import { fallbackMessage, modFromPath } from './messages.js';
import styles from './AskWidget.module.scss';

const MAX_HISTORY = 6;

function toHistory(turns) {
  return turns
    .flatMap((turn) => {
      if (turn.kind === 'question') return [{ role: 'user', content: turn.text }];
      if (turn.kind === 'answer') return [{ role: 'assistant', content: turn.text }];
      return [];
    })
    .slice(-MAX_HISTORY);
}

function linkProps(href) {
  return href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};
}

export default function AskWidget() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const { pathname } = useLocation();
  const buttonRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const mod = modFromPath(pathname, mods);

  useEffect(() => {
    if (open) inputRef.current.focus();
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [turns, pending]);

  function close() {
    setOpen(false);
    buttonRef.current.focus();
  }

  async function send() {
    const question = input.trim();
    if (!question || pending) return;
    const history = toHistory(turns);
    setTurns((current) => [...current, { kind: 'question', text: question }]);
    setInput('');
    setPending(true);
    const result = await askQuestion({ question, history, mod: mod?.slug ?? null });
    setPending(false);
    setTurns((current) => [
      ...current,
      result.status === 'answer'
        ? { kind: 'answer', text: result.answer, sources: result.sources }
        : { kind: 'fallback', ...fallbackMessage(result.status, mod) },
    ]);
  }

  function onInputKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  return (
    <div className={styles.widget}>
      {open && (
        <div
          id="ask-panel"
          className={styles.panel}
          role="dialog"
          aria-labelledby="ask-title"
          onKeyDown={(event) => event.key === 'Escape' && close()}
        >
          <div className={styles.header}>
            <h2 id="ask-title" className={styles.title}>Ask about our mods</h2>
            <button type="button" className={styles.close} aria-label="Close" onClick={close}>
              ×
            </button>
          </div>
          <div ref={listRef} className={styles.messages} aria-live="polite">
            {turns.map((turn, i) =>
              turn.kind === 'question' ? (
                <p key={i} className={styles.question}>{turn.text}</p>
              ) : (
                <div key={i} className={styles.reply}>
                  <p>{turn.text}</p>
                  {turn.kind === 'answer' && turn.sources.length > 0 && (
                    <ul className={styles.links}>
                      {turn.sources.map((source) => (
                        <li key={source.url}>
                          <Link to={source.url}>{source.title}</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {turn.kind === 'fallback' && turn.links.length > 0 && (
                    <ul className={styles.links}>
                      {turn.links.map((link) => (
                        <li key={link.href}>
                          <a href={link.href} {...linkProps(link.href)}>{link.label}</a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ),
            )}
            {pending && <p className={styles.pending}>Looking through the docs…</p>}
          </div>
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
          >
            <textarea
              ref={inputRef}
              className={styles.input}
              aria-label="Your question"
              placeholder="Ask about our mods…"
              maxLength={500}
              rows={2}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={onInputKeyDown}
            />
            <button type="submit" className={styles.send} disabled={!input.trim() || pending}>
              Ask
            </button>
          </form>
          <p className={styles.note}>We don't store your questions.</p>
        </div>
      )}
      <button
        ref={buttonRef}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="ask-panel"
        onClick={() => (open ? close() : setOpen(true))}
      >
        Ask
      </button>
    </div>
  );
}
