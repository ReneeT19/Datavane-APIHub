import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApiForm } from '@/components/api-form';
import { FormPage } from '@/components/form-page';
import { apiDetailHref, safeInternalPath } from '@/lib/links';
import { getApiById, listCategories } from '@/server/catalog';

export const dynamic = 'force-dynamic';

interface EditApiPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: EditApiPageProps): Promise<Metadata> {
  const { id } = await params;
  const api = await getApiById(id);
  return { title: api ? `Edit ${api.name}` : 'API not found' };
}

export default async function EditApiPage({ params, searchParams }: EditApiPageProps) {
  const { id } = await params;
  const from = safeInternalPath((await searchParams).from);
  const returnTo = from === '/' ? undefined : from;

  const [api, categories] = await Promise.all([getApiById(id), listCategories()]);

  if (!api) notFound();

  const detailHref = apiDetailHref(api.id, returnTo);

  return (
    <FormPage
      backHref={detailHref}
      backLabel={api.name}
      title={`Edit ${api.name}`}
      description="Saving replaces the endpoint list with exactly what is shown below."
    >
      <ApiForm
        mode="edit"
        initial={api}
        categories={categories.map((entry) => entry.category)}
        successHref={detailHref}
        cancelHref={detailHref}
      />
    </FormPage>
  );
}
