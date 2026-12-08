import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CopyButton } from '@/components/copy-button';
import { DeleteApiButton } from '@/components/delete-api-button';
import { MethodBadge } from '@/components/method-badge';
import { formatDate, pluralize } from '@/lib/format';
import { apiEditHref, safeInternalPath, withNotice } from '@/lib/links';
import { catalogHref } from '@/lib/list-params';
import { HTTP_METHODS } from '@/lib/schemas/api';
import { getApiById } from '@/server/catalog';
import styles from './detail.module.scss';

export const dynamic = 'force-dynamic';

interface ApiDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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

export default async function ApiDetailPage({ params, searchParams }: ApiDetailPageProps) {
  const { id } = await params;
  const rawSearchParams = await searchParams;

  const api = await getApiById(id);

  // unknown ids - 404
  if (!api) notFound();

  // Where "Catalog" goes back to: the exact list the user came from, validated so
  // the parameter can only ever point inside this application.
  const from = safeInternalPath(rawSearchParams.from);
  const returnTo = from === '/' ? undefined : from;

  const methodsUsed = HTTP_METHODS.filter((method) =>
    api.endpoints.some((endpoint) => endpoint.method === method),
  );

  return (
    <article className={styles.page}>
      {/*
        Explicit way back. It points at the catalog URL the user actually came from
        (search, filters, sort and page included) instead of relying on the browser's
        back arrow, which is not discoverable and can leave the application entirely.
      */}
      <Link href={from} className={styles.back} data-testid="back-button">
        <span className={styles.backArrow} aria-hidden="true">
          ←
        </span>
        Back to catalog
      </Link>

      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <ol className={styles.breadcrumbList}>
          <li>
            <Link href={from} className={styles.crumbLink} data-testid="back-to-catalog">
              Catalog
            </Link>
          </li>
          <li className={styles.crumbSeparator} aria-hidden="true">
            /
          </li>
          <li>
            <Link href={catalogHref({}, { category: api.category })} className={styles.crumbLink}>
              {api.category}
            </Link>
          </li>
          <li className={styles.crumbSeparator} aria-hidden="true">
            /
          </li>
          <li>
            <span className={styles.crumbCurrent} aria-current="page">
              {api.name}
            </span>
          </li>
        </ol>
      </nav>

      <header className={styles.header}>
        <div className={styles.titleRow}>
          <div className={styles.titleBlock}>
            <p className={styles.eyebrow}>
              {api.category} · {api.internal ? 'Internal API' : 'Public API'}
            </p>
            <h1 className={styles.title} data-testid="api-title">
              {api.name}
            </h1>
            <p className={styles.description}>{api.description}</p>
          </div>

          <div className={styles.actions}>
            <Link
              href={apiEditHref(api.id, returnTo)}
              className={styles.editButton}
              data-testid="edit-api"
            >
              Edit API
            </Link>
            <DeleteApiButton
              apiId={api.id}
              apiName={api.name}
              redirectTo={withNotice(from, 'deleted')}
            />
            <a
              href={`/api/apis/${api.id}`}
              className={styles.jsonLink}
              target="_blank"
              rel="noreferrer"
              data-testid="view-json"
            >
              View JSON <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <dl className={styles.meta}>
          <div className={styles.metaItem}>
            <dt>Category</dt>
            <dd>
              <Link
                href={catalogHref({}, { category: api.category })}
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
              {methodsUsed.length > 0 ? (
                methodsUsed.map((method) => <MethodBadge key={method} method={method} />)
              ) : (
                <span className={styles.metaMuted}>None yet</span>
              )}
            </dd>
          </div>
          <div className={styles.metaItem}>
            <dt>Last updated</dt>
            <dd>{formatDate(api.updatedAt)}</dd>
          </div>
        </dl>
      </header>

      <section className={styles.endpoints} aria-labelledby="endpoints-heading">
        <div className={styles.sectionHead}>
          <h2 id="endpoints-heading" className={styles.sectionTitle}>
            Endpoints
          </h2>
          <p className={styles.sectionMeta} data-testid="endpoint-count">
            {pluralize(api.endpointCount, 'endpoint')}
          </p>
        </div>

        {api.endpoints.length > 0 ? (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <caption className="srOnly">
                Endpoints exposed by the {api.name} API, in the order the API defines them
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={`${styles.headCell} ${styles.positionCell}`}>
                    #
                  </th>
                  <th scope="col" className={styles.headCell}>
                    Method
                  </th>
                  <th scope="col" className={styles.headCell}>
                    Path
                  </th>
                  <th scope="col" className={styles.headCell}>
                    Summary
                  </th>
                </tr>
              </thead>
              <tbody>
                {api.endpoints.map((endpoint, index) => (
                  <tr key={endpoint.id} className={styles.bodyRow} data-testid="endpoint-row">
                    <td className={`${styles.cell} ${styles.positionCell}`} data-label="#">
                      {index + 1}
                    </td>
                    <td className={styles.cell} data-label="Method">
                      <MethodBadge method={endpoint.method} />
                    </td>
                    <td className={styles.cell} data-label="Path">
                      <span className={styles.pathCell}>
                        <code className={styles.path}>{renderPath(endpoint.path)}</code>
                        <CopyButton value={endpoint.path} noun="path" />
                      </span>
                    </td>
                    <td className={`${styles.cell} ${styles.summaryCell}`} data-label="Summary">
                      {endpoint.summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={styles.endpointEmpty} data-testid="endpoint-empty">
            This API has no endpoints recorded yet. Use <strong>Edit API</strong> to add the first
            one.
          </p>
        )}

        <p className={styles.footnote}>
          Endpoints are listed in the order the API defines them (stored as an explicit position),
          not alphabetically.
        </p>
      </section>
    </article>
  );
}
