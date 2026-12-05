import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ApiForm } from '@/components/api-form';
import { FormPage } from '@/components/form-page';
import { getApiById, listCategories } from '@/server/catalog';

export const dynamic = 'force-dynamic';

interface EditApiPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: EditApiPageProps): Promise<Metadata> {
  const { id } = await params;
  const api = await getApiById(id);
  return { title: api ? `Edit ${api.name}` : 'API not found' };
}

export default async function EditApiPage({ params }: EditApiPageProps) {
  const { id } = await params;

  const [api, categories] = await Promise.all([getApiById(id), listCategories()]);

  if (!api) notFound();

  return (
    <FormPage
      backHref={`/apis/${api.id}`}
      backLabel={api.name}
      title={`Edit ${api.name}`}
      description="Saving replaces the endpoint list with exactly what is shown below."
    >
      <ApiForm mode="edit" initial={api} categories={categories.map((entry) => entry.category)} />
    </FormPage>
  );
}
