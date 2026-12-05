import type { Metadata } from 'next';
import { ApiForm } from '@/components/api-form';
import { FormPage } from '@/components/form-page';
import { listCategories } from '@/server/catalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'New API',
};

export default async function NewApiPage() {
  // Existing categories are offered as suggestions so the catalog stays tidy.
  const categories = await listCategories();

  return (
    <FormPage
      backHref="/"
      backLabel="All APIs"
      title="New API"
      description="Add an API to the catalog. The browser and the REST layer validate with the same Zod schema, so what you see here is exactly what the API enforces."
    >
      <ApiForm mode="create" categories={categories.map((entry) => entry.category)} />
    </FormPage>
  );
}
