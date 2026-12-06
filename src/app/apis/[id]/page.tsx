import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DeleteApiButton } from '@/components/delete-api-button';
import { MethodBadge } from '@/components/method-badge';
import { formatDate, pluralize } from '@/lib/format';
import { HTTP_METHODS } from '@/lib/schemas/api';
import { getApiById } from '@/server/catalog';
import styles from './detail.module.scss';

export const dynamic = 'force-dynamic';

interface ApiDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ApiDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const api = await getApiById(id);

  if (!api) return { title: 'API not found' };

  return { title: `${api.name} API`, description: api.description };
}

/** Renders `/jobs/{jobId}` with the placeholder highlighted. */
function renderPath(path: string) {
  return path.split(/(\{[^}]+\})/g).map((segment, index) =>
    segment.startsWith('{') ? (
      <span key={index} className={styles.param}>
        {segment}
      </span>
    ) : (
      <span key={index}>{segment}</span>
    ),
  );
}

export default async function ApiDetailPage({ params }: ApiDetailPageProps) {
  const { id } = await params;
  const api = await getApiById(id);

  if (!api) notFound();

  const methodsUsed = HTTP_METHODS.filter((method) =>
    api.endpoints.some((endpoint) => endpoint.method === method),
  );

  return (
    <article className={styles.page}>
      <Link href="/" className={styles.back}>
        ← All APIs
      </Link>

      <header className={styles.header}>
        <div className={styles.titleRow}>
          <div>
            <h1 className={styles.title} data-testid="api-title">
              {api.name}
            </h1>
            <p className={styles.description}>{api.description}</p>
          </div>

          <div className={styles.actions}>
            <Link
              href={`/apis/${api.id}/edit`}
              className={styles.editButton}
              data-testid="edit-api"
            >
              Edit API
            </Link>
            <DeleteApiButton apiId={api.id} apiName={api.name} />
          </div>
        </div>

        <dl className={styles.meta}>
          <div className={styles.metaItem}>
            <dt>Category</dt>
            <dd>
              <Link
                href={`/?category=${encodeURIComponent(api.category)}`}
                className={styles.categoryLink}
                data-testid="detail-category"
              >
                {api.category}
              </Link>
            </dd>
          </div>
          <div className={styles.metaItem}>
            <dt>Visibility</dt>
            <dd>{api.internal ? 'Internal' : 'Public'}</dd>
          </div>
          <div className={styles.metaItem}>
            <dt>Endpoints</dt>
            <dd>{api.endpointCount}</dd>
          </div>
          <div className={styles.metaItem}>
            <dt>Methods</dt>
            <dd className={styles.methodList}>
              {methodsUsed.map((method) => (
                <MethodBadge key={method} method={method} />
              ))}
            </dd>
          </div>
          <div className={styles.metaItem}>
            <dt>Last updated</dt>
            <dd>{formatDate(api.updatedAt)}</dd>
          </div>
        </dl>
      </header>

      <section aria-labelledby="endpoints-heading">
        <div className={styles.endpointsHeader}>
          <h2 id="endpoints-heading" className={styles.sectionTitle}>
            Endpoints
          </h2>
          <p className={styles.sectionMeta} data-testid="endpoint-count">
            {pluralize(api.endpointCount, 'endpoint')}
          </p>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <caption className="srOnly">Endpoints exposed by the {api.name} API</caption>
            <thead>
              <tr>
                <th scope="col" className={`${styles.tableHead} ${styles.positionHead}`}>
                  #
                </th>
                <th scope="col" className={styles.tableHead}>
                  Method
                </th>
                <th scope="col" className={styles.tableHead}>
                  Path
                </th>
                <th scope="col" className={styles.tableHead}>
                  Summary
                </th>
              </tr>
            </thead>
            <tbody>
              {api.endpoints.map((endpoint, index) => (
                <tr key={endpoint.id} className={styles.bodyRow} data-testid="endpoint-row">
                  <td className={`${styles.tableCell} ${styles.positionCell}`}>{index + 1}</td>
                  <td className={styles.tableCell}>
                    <MethodBadge method={endpoint.method} />
                  </td>
                  <td className={styles.tableCell}>
                    <code className={styles.path}>{renderPath(endpoint.path)}</code>
                  </td>
                  <td className={`${styles.tableCell} ${styles.summaryCell}`}>
                    {endpoint.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className={styles.footnote}>
          Listed in the order the API defines them (stored as an explicit endpoint position), not
          alphabetically. Created {formatDate(api.createdAt)} · id <code>{api.id}</code> · also
          available as JSON at <code>/api/apis/{api.id}</code>
        </p>
      </section>
    </article>
  );
}
