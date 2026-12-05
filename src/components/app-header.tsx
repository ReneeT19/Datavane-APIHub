import Link from 'next/link';
import styles from './app-header.module.scss';

/** Server component: the shell is static, so it costs no client JavaScript. */
export function AppHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="APIHub home">
          <span className={styles.mark} aria-hidden="true">
            ◆
          </span>
          <span>
            <span className={styles.brandName}>APIHub</span>
            <span className={styles.brandMeta}>Datavane · API Experience</span>
          </span>
        </Link>

        <nav className={styles.nav} aria-label="Primary">
          <Link href="/" className={styles.navLink}>
            Catalog
          </Link>
          <Link href="/apis/new" className={styles.cta}>
            <span aria-hidden="true">+</span> New API
          </Link>
        </nav>
      </div>
    </header>
  );
}
