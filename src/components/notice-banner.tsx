'use client';

import { useEffect, useState } from 'react';
import styles from './notice-banner.module.scss';

/**
 * Post-mutation feedback (`/?notice=deleted`).
 *
 * The flag travels in the URL so the server can render the confirmation without any
 * client-side state, but it is a **one-shot event, not page state**. Two rules keep
 * it from turning into a permanent banner:
 *
 *   1. the flag is removed from the URL as soon as the message has been shown, so a
 *      refresh, a bookmark or a shared link never replays a past action;
 *   2. the banner is dismissible and retires itself after a few seconds, so the page
 *      is never occupied by a message about something that already happened.
 *
 * The message lives in state (seeded from the prop) instead of being derived from the
 * prop alone: the refresh triggered by the delete flow and the URL cleanup can race,
 * and the confirmation must survive that race once it is on screen.
 */
const NOTICES: Record<string, string> = {
  deleted: 'API deleted — it no longer appears in the catalog.',
  created: 'API created.',
  updated: 'API updated.',
};

/** Long enough to read one line, short enough that it does not linger. */
const AUTO_DISMISS_MS = 8000;

export function NoticeBanner({ notice }: { notice?: string }) {
  // Seeded from the prop so the server-rendered HTML already contains the banner
  // (no layout shift); navigations to a new notice still raise it through the effect.
  const [active, setActive] = useState<string | null>(notice ?? null);

  useEffect(() => {
    if (!notice) return;
    setActive(notice);

    const url = new URL(window.location.href);
    if (!url.searchParams.has('notice')) return;

    // One-shot: drop the flag without a server round-trip and without adding a
    // history entry, so "back" does not resurrect it either.
    url.searchParams.delete('notice');
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [notice]);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setActive(null), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [active]);

  const message = active ? NOTICES[active] : undefined;
  if (!message) return null;

  return (
    <div className={styles.banner} data-testid="notice-banner">
      <p className={styles.text} role="status">
        {message}
      </p>
      <button
        type="button"
        className={styles.dismiss}
        onClick={() => setActive(null)}
        aria-label="Dismiss message"
        data-testid="dismiss-notice"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
}
