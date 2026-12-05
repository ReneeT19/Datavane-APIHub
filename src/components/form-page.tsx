import Link from 'next/link';
import styles from './form-page.module.scss';

interface FormPageProps {
  backHref: string;
  backLabel: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}

/** Shared shell for the create and edit pages. */
export function FormPage({ backHref, backLabel, title, description, children }: FormPageProps) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href={backHref} className={styles.back}>
          ← {backLabel}
        </Link>
        <h1 className={styles.title}>{title}</h1>
        {description ? <p className={styles.description}>{description}</p> : null}
      </header>
      {children}
    </div>
  );
}
