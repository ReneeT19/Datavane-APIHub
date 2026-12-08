'use client';

import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { requestJson } from '@/lib/client-api';
import styles from './delete-api-button.module.scss';

interface DeleteApiButtonProps {
  apiId: string;
  apiName: string;
  /** Where to return after a successful delete — keeps the current filters and page. */
  redirectTo?: string;
  /** `quiet` is used on catalog cards so the action does not compete with discovery. */
  variant?: 'default' | 'quiet';
}

/**
 * Destructive action with a native <dialog> confirmation:
 * - modal + Esc handling for free, focus stays inside the dialog,
 * - the API is only deleted after an explicit confirm,
 * - the view refreshes through the server (`router.refresh()`), so the card/row
 *   disappears without the client owning the catalog state.
 */
export function DeleteApiButton({
  apiId,
  apiName,
  redirectTo = '/?notice=deleted',
  variant = 'default',
}: DeleteApiButtonProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);

    const result = await requestJson<null>(`/api/apis/${apiId}`, { method: 'DELETE' });

    setIsDeleting(false);

    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    dialogRef.current?.close();
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        className={variant === 'quiet' ? `${styles.trigger} ${styles.quiet}` : styles.trigger}
        onClick={() => {
          setError(null);
          dialogRef.current?.showModal();
        }}
        aria-label={variant === 'quiet' ? `Delete ${apiName}` : undefined}
        data-testid="delete-api"
      >
        Delete
      </button>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={titleId}
        // A click on the backdrop (the dialog element itself) closes it.
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
      >
        <h2 id={titleId} className={styles.dialogTitle}>
          Delete “{apiName}”?
        </h2>
        <p className={styles.dialogBody}>
          This removes the API and its endpoints from the catalog. The original data can be restored
          with <code>npm run db:restore</code>.
        </p>

        <p className={styles.dialogRequest} data-testid="delete-request">
          <code>DELETE /api/apis/{apiId}</code>
        </p>

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}

        <div className={styles.dialogActions}>
          <button
            type="button"
            className={styles.cancel}
            onClick={() => dialogRef.current?.close()}
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.confirm}
            onClick={handleDelete}
            disabled={isDeleting}
            data-testid="confirm-delete"
          >
            {isDeleting ? 'Deleting…' : 'Delete API'}
          </button>
        </div>
      </dialog>
    </>
  );
}
