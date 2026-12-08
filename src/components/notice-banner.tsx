'use client';
// ?notice= is one-shot: strip it from the url, then auto-dismiss

import { useEffect, useState } from 'react';
import styles from './notice-banner.module.scss';

const NOTICES: Record<string, string> = {
  deleted: 'API deleted — it no longer appears in the catalog.',
  created: 'API created.',
  updated: 'API updated.',
};

const AUTO_DISMISS_MS = 8000;

export function NoticeBanner({ notice }: { notice?: string }) {
  const [dismissed, setDismissed] = useState<string | null>(null);
  const active = notice && notice !== dismissed ? notice : null;

  useEffect(() => {
    if (!notice) return;

    const url = new URL(window.location.href);
    if (!url.searchParams.has('notice')) return;

    url.searchParams.delete('notice');
    // drop the flag without a reload or a history entry
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [notice]);

  useEffect(() => {
    if (!active) return;
    const shown = active;
    const timer = window.setTimeout(() => setDismissed(shown), AUTO_DISMISS_MS);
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
        onClick={() => setDismissed(active)}
        aria-label="Dismiss message"
        data-testid="dismiss-notice"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
}
