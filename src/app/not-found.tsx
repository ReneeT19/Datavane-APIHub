import Link from 'next/link';

export const metadata = {
  title: 'Not found',
};

export default function NotFound() {
  return (
    <div style={{ maxWidth: '40rem', paddingBlock: '3rem' }}>
      <p
        style={{
          color: 'var(--accent)',
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          fontSize: '0.76rem',
        }}
      >
        404
      </p>
      <h1 style={{ marginTop: '0.4rem', fontSize: '1.7rem', letterSpacing: '-0.02em' }}>
        That API is not in the catalog
      </h1>
      <p style={{ marginTop: '0.6rem', color: 'var(--text-muted)' }}>
        It may have been deleted, or the link may point at an id that never existed.
      </p>
      <p style={{ marginTop: '1.2rem' }}>
        <Link
          href="/"
          style={{
            display: 'inline-block',
            padding: '0.5rem 0.95rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--accent)',
            color: 'var(--accent-contrast)',
            fontWeight: 600,
          }}
        >
          Back to the catalog
        </Link>
      </p>
    </div>
  );
}
