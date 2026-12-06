'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { requestJson } from '@/lib/client-api';
import {
  createApiSchema,
  HTTP_METHODS,
  toFieldErrors,
  type FieldError,
  type HttpMethod,
} from '@/lib/schemas/api';
import type { ApiDetail } from '@/lib/types';
import styles from './api-form.module.scss';

interface EndpointRow {
  key: string;
  method: HttpMethod;
  path: string;
  summary: string;
}

interface FormValues {
  name: string;
  category: string;
  description: string;
  internal: boolean;
  endpoints: EndpointRow[];
}

interface ApiFormProps {
  mode: 'create' | 'edit';
  categories: string[];
  initial?: ApiDetail;
  /** Where to go after a successful save (keeps the catalog return target). */
  successHref?: string;
  /** Where "Cancel" goes. */
  cancelHref?: string;
}

let rowSequence = 0;

function newRow(): EndpointRow {
  rowSequence += 1;
  return { key: `endpoint-row-${rowSequence}`, method: 'GET', path: '', summary: '' };
}

const MAX_DESCRIPTION = 280;

/**
 * Create/edit form.
 *
 * Validation runs twice on purpose:
 *   1. here, with the shared Zod schema, so the user gets instant feedback;
 *   2. again in POST/PATCH, because a client is never trusted.
 * A 422 response's `details[].field` (e.g. "endpoints.0.path") is mapped straight
 * onto the matching input, so server-side and client-side errors look identical.
 */
export function ApiForm({ mode, categories, initial, successHref, cancelHref }: ApiFormProps) {
  const router = useRouter();

  const [values, setValues] = useState<FormValues>(() => ({
    name: initial?.name ?? '',
    category: initial?.category ?? '',
    description: initial?.description ?? '',
    internal: initial?.internal ?? false,
    endpoints: initial?.endpoints.map((endpoint) => ({
      key: endpoint.id,
      method: endpoint.method,
      path: endpoint.path,
      summary: endpoint.summary,
    })) ?? [newRow()],
  }));

  const [errors, setErrors] = useState<FieldError[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const errorFor = (field: string): string | undefined =>
    errors.find((error) => error.field === field)?.message;

  function update<K extends keyof FormValues>(field: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function updateEndpoint(index: number, patch: Partial<EndpointRow>) {
    setValues((current) => ({
      ...current,
      endpoints: current.endpoints.map((endpoint, position) =>
        position === index ? { ...endpoint, ...patch } : endpoint,
      ),
    }));
  }

  function addEndpoint() {
    setValues((current) => ({ ...current, endpoints: [...current.endpoints, newRow()] }));
  }

  function removeEndpoint(index: number) {
    setValues((current) => ({
      ...current,
      endpoints: current.endpoints.filter((_, position) => position !== index),
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const payload = {
      name: values.name,
      category: values.category,
      description: values.description,
      internal: values.internal,
      endpoints: values.endpoints.map(({ method, path, summary }) => ({ method, path, summary })),
    };

    const parsed = createApiSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error));
      setFormError('Please fix the highlighted fields and try again.');
      return;
    }

    setErrors([]);
    setIsSubmitting(true);

    const url = mode === 'create' ? '/api/apis' : `/api/apis/${initial?.id ?? ''}`;
    const result = await requestJson<ApiDetail>(url, {
      method: mode === 'create' ? 'POST' : 'PATCH',
      body: JSON.stringify(parsed.data),
    });

    setIsSubmitting(false);

    if (!result.ok) {
      setErrors(result.error.details ?? []);
      setFormError(result.error.message);
      return;
    }

    router.push(successHref ?? `/apis/${result.data.id}`);
    router.refresh();
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate data-testid="api-form">
      <div className={styles.grid}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="api-name">
            Name
          </label>
          <input
            id="api-name"
            className={styles.control}
            value={values.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="Payments"
            aria-invalid={Boolean(errorFor('name'))}
            aria-describedby={errorFor('name') ? 'api-name-error' : undefined}
            data-testid="name-input"
          />
          {errorFor('name') ? (
            <p id="api-name-error" className={styles.errorText} role="alert">
              {errorFor('name')}
            </p>
          ) : null}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="api-category">
            Category
          </label>
          <input
            id="api-category"
            className={styles.control}
            list="api-category-options"
            value={values.category}
            onChange={(event) => update('category', event.target.value)}
            placeholder="Compute"
            aria-invalid={Boolean(errorFor('category'))}
            aria-describedby={errorFor('category') ? 'api-category-error' : undefined}
            data-testid="category-input"
          />
          <datalist id="api-category-options">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          {errorFor('category') ? (
            <p id="api-category-error" className={styles.errorText} role="alert">
              {errorFor('category')}
            </p>
          ) : null}
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="api-description">
          Description
        </label>
        <textarea
          id="api-description"
          className={`${styles.control} ${styles.textarea}`}
          value={values.description}
          onChange={(event) => update('description', event.target.value)}
          placeholder="What does this API do, in one sentence?"
          aria-invalid={Boolean(errorFor('description'))}
          aria-describedby={
            errorFor('description') ? 'api-description-error' : 'api-description-hint'
          }
          data-testid="description-input"
        />
        {errorFor('description') ? (
          <p id="api-description-error" className={styles.errorText} role="alert">
            {errorFor('description')}
          </p>
        ) : (
          <p id="api-description-hint" className={styles.hint}>
            {values.description.length}/{MAX_DESCRIPTION} characters
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label className={styles.checkbox} htmlFor="api-internal">
          <input
            id="api-internal"
            type="checkbox"
            checked={values.internal}
            onChange={(event) => update('internal', event.target.checked)}
            data-testid="internal-checkbox"
          />
          <span>
            <strong>Internal API</strong> — only intended for Datavane teams.
          </span>
        </label>
      </div>

      <fieldset className={styles.endpointsFieldset}>
        <legend className={styles.legend}>Endpoints</legend>

        {errorFor('endpoints') ? (
          <p className={styles.errorText} role="alert">
            {errorFor('endpoints')}
          </p>
        ) : null}

        <div className={styles.endpointList}>
          {values.endpoints.map((endpoint, index) => {
            const pathError = errorFor(`endpoints.${index}.path`);
            const summaryError = errorFor(`endpoints.${index}.summary`);

            return (
              <div
                key={endpoint.key}
                className={styles.endpointRow}
                data-testid="endpoint-editor-row"
              >
                <div className={styles.endpointInputs}>
                  <select
                    className={`${styles.control} ${styles.methodSelect}`}
                    value={endpoint.method}
                    onChange={(event) =>
                      updateEndpoint(index, { method: event.target.value as HttpMethod })
                    }
                    aria-label={`Method for endpoint ${index + 1}`}
                    data-testid={`endpoint-method-${index}`}
                  >
                    {HTTP_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>

                  <input
                    className={`${styles.control} ${styles.pathInput}`}
                    value={endpoint.path}
                    onChange={(event) => updateEndpoint(index, { path: event.target.value })}
                    placeholder="/jobs/{jobId}/results"
                    aria-label={`Path for endpoint ${index + 1}`}
                    aria-invalid={Boolean(pathError)}
                    data-testid={`endpoint-path-${index}`}
                  />

                  <input
                    className={`${styles.control} ${styles.summaryInput}`}
                    value={endpoint.summary}
                    onChange={(event) => updateEndpoint(index, { summary: event.target.value })}
                    placeholder="List the results of a job"
                    aria-label={`Summary for endpoint ${index + 1}`}
                    aria-invalid={Boolean(summaryError)}
                    data-testid={`endpoint-summary-${index}`}
                  />

                  <button
                    type="button"
                    className={styles.removeButton}
                    onClick={() => removeEndpoint(index)}
                    disabled={values.endpoints.length === 1}
                    aria-label={`Remove endpoint ${index + 1}`}
                  >
                    ×
                  </button>
                </div>

                {pathError || summaryError ? (
                  <p className={styles.rowError} role="alert">
                    {pathError ?? summaryError}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className={styles.addButton}
          onClick={addEndpoint}
          data-testid="add-endpoint"
        >
          + Add endpoint
        </button>
      </fieldset>

      {formError ? (
        <p className={styles.formError} role="alert" data-testid="form-error">
          {formError}
        </p>
      ) : null}

      <div className={styles.actions}>
        <Link
          href={cancelHref ?? (mode === 'create' ? '/' : `/apis/${initial?.id ?? ''}`)}
          className={styles.cancelButton}
        >
          Cancel
        </Link>
        <button
          type="submit"
          className={styles.submitButton}
          disabled={isSubmitting}
          data-testid="submit-api"
        >
          {isSubmitting ? 'Saving…' : mode === 'create' ? 'Create API' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
