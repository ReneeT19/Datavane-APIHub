import type { Metadata } from 'next';
import { AppFooter } from '@/components/app-footer';
import { AppHeader } from '@/components/app-header';
// @ts-ignore Next.js handles global SCSS imports at build time.
import './globals.scss';
import styles from './layout.module.scss';

export const metadata: Metadata = {
  title: {
    default: 'APIHub — Datavane API catalog',
    template: '%s · APIHub',
  },
  description:
    'Browse, search and maintain every API in the Datavane platform: endpoints, categories and ownership in one place.',
  applicationName: 'APIHub',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className={styles.skipLink} href="#main">
          Skip to content
        </a>
        <AppHeader />
        <main id="main" className={styles.main}>
          {children}
        </main>
        <AppFooter />
      </body>
    </html>
  );
}
