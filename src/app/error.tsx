'use client';

import Link from 'next/link';

/**
 * Route-level error boundary.
 * Usually means Postgres is not running — the message points at the fix.
 */
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div style={{ maxWidth: '42rem', paddingBlock: '2.5rem' }}>
      <p
        style={{
          color: 'var(--danger)',
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          fontSize: '0.76rem',
        }}
      >
        Something broke
      </p>
      <h1 style={{ marginTop: '0.4rem', fontSize: '1.6rem', letterSpacing: '-0.02em' }}>
        The catalog could not be loaded
      </h1>
      <p style={{ marginTop: '0.6rem', color: 'var(--text-muted)' }}>
        Is PostgreSQL running? Start it with <code>npm run db:up</code>, then try again.
      </p>
      <p style={{ marginTop: '0.4rem', color: 'var(--text-faint)', fontSize: '0.82rem' }}>
        {error.message}
      </p>
      <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1.2rem' }}>
        <button
          type="button"
          onClick={reset}
          style={{
            padding: '0.5rem 0.95rem',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-strong)',
            background: 'var(--surface)',
            fontWeight: 600,
          }}
        >
          Try again
        </button>
        <Link
          href="/"
          style={{
            padding: '0.5rem 0.95rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--accent)',
            color: 'var(--accent-contrast)',
            fontWeight: 600,
          }}
        >
          Back to the catalog
        </Link>
      </div>
    </div>
  );
}
