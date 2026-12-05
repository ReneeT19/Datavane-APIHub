import styles from './notice-banner.module.scss';

/**
 * Post-mutation feedback carried in the URL (`/?notice=deleted`).
 * Keeping it in the URL means it survives a refresh and needs no client state.
 */
const NOTICES: Record<string, string> = {
  deleted: 'API deleted — it no longer appears in the catalog.',
  created: 'API created.',
  updated: 'API updated.',
};

export function NoticeBanner({ notice }: { notice: string }) {
  const message = NOTICES[notice];
  if (!message) return null;

  return (
    <p className={styles.banner} role="status" data-testid="notice-banner">
      {message}
    </p>
  );
}
