import Link from 'next/link';
import styles from './app-footer.module.scss';

export function AppFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <span>APIHub · catalog seeded from apis.json · Next.js, Prisma and PostgreSQL</span>
        <span>
          This page’s data comes from{' '}
          <Link href="/api/apis" className={styles.link}>
            GET /api/apis
          </Link>
        </span>
      </div>
    </footer>
  );
}
