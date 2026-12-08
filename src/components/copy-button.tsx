'use client';
// feedback is tagged with the value, so a new value clears it

import { useEffect, useRef, useState } from 'react';
import styles from './copy-button.module.scss';

type CopyStatus = 'idle' | 'copied' | 'failed';

const FEEDBACK_MS = 2000;

async function writeToClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {}

  try {
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.top = '-1000px';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(field);
    return copied;
  } catch {
    return false;
  }
}

interface CopyButtonProps {
  value: string;
  noun?: string;
  testId?: string;
}

export function CopyButton({ value, noun = 'path', testId = 'copy-path' }: CopyButtonProps) {
  const [feedback, setFeedback] = useState<{ value: string; status: CopyStatus }>({
    value,
    status: 'idle',
  });
  const status: CopyStatus = feedback.value === value ? feedback.status : 'idle';
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  async function handleCopy() {
    const copied = await writeToClipboard(value);

    setFeedback({ value, status: copied ? 'copied' : 'failed' });

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(
      () =>
        setFeedback((previous) =>
          previous.value === value ? { ...previous, status: 'idle' } : previous,
        ),
      FEEDBACK_MS,
    );
  }

  const visibleLabel =
    status === 'copied' ? 'Copied' : status === 'failed' ? 'Copy failed' : 'Copy';
  const accessibleLabel =
    status === 'copied'
      ? `Copied ${noun} ${value}`
      : status === 'failed'
        ? `Copy failed for ${noun} ${value}`
        : `Copy ${noun} ${value}`;

  return (
    <span className={styles.wrapper}>
      <button
        type="button"
        className={styles.button}
        data-status={status}
        onClick={handleCopy}
        aria-label={accessibleLabel}
        data-testid={testId}
      >
        <span className={styles.icon} aria-hidden="true">
          {status === 'copied' ? (
            <svg viewBox="0 0 16 16" width="13" height="13" focusable="false">
              <path
                d="M3 8.5l3.2 3.2L13 4.9"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" width="13" height="13" focusable="false">
              <rect
                x="2.6"
                y="5.4"
                width="8"
                height="8"
                rx="1.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
              />
              <path
                d="M5.4 3.4v-.1A1.6 1.6 0 0 1 7 1.7h5.4A1.6 1.6 0 0 1 14 3.3v5.4a1.6 1.6 0 0 1-1.6 1.6h-.1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
              />
            </svg>
          )}
        </span>
        <span className={styles.label}>{visibleLabel}</span>
      </button>

      <span className="srOnly" role="status" aria-live="polite">
        {status === 'copied'
          ? `${value} copied to the clipboard.`
          : status === 'failed'
            ? 'The clipboard is not available. Select the path and copy it manually.'
            : ''}
      </span>
    </span>
  );
}
