import styles from './app-footer.module.scss';

/**
 * Quiet developer affordances, not provenance claims.
 *
 * These are links *to* the REST surface, which is true no matter how a page reads its
 * data: reads are server-rendered in-process from `src/server/catalog.ts`, and only
 * writes travel through `/api/apis` (see the call shown next to Save and Delete).
 */
export function AppFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <span>APIHub · Datavane API catalog · seeded from apis.json</span>
        <span>© 2026 Datavane. All rights reserved.</span>

        <nav className={styles.links} aria-label="Developer endpoints">
          <a
            href="/api/apis"
            target="_blank"
            rel="noreferrer"
            className={styles.link}
            data-testid="footer-rest-api"
          >
            REST API <span aria-hidden="true">↗</span>
          </a>
          <a
            href="/api/health"
            target="_blank"
            rel="noreferrer"
            className={styles.link}
            data-testid="footer-health"
          >
            Health <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </div>
    </footer>
  );
}
