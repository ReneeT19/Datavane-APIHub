'use client';
// native <dialog> confirm, then delete and refresh

import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { requestJson } from '@/lib/client-api';
import styles from './delete-api-button.module.scss';

interface DeleteApiButtonProps {
  apiId: string;
  apiName: string;
  redirectTo?: string;
  variant?: 'default' | 'quiet';
}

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
