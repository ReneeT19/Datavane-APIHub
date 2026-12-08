'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './copy-button.module.scss';

type CopyStatus = 'idle' | 'copied' | 'failed';

/** How long "Copied" stays on the button before it returns to its idle label. */
const FEEDBACK_MS = 2000;

/**
 * Copies `value` to the clipboard.
 *
 * `navigator.clipboard` needs a secure context (https or localhost) and can still be
 * refused by the browser, so there is a synchronous fallback that works everywhere
 * else. Returning a boolean keeps the caller free of browser-API details.
 */
async function writeToClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the legacy path: insecure context or a denied permission.
  }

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
  /** The exact text written to the clipboard, e.g. an endpoint path. */
  value: string;
  /** What is being copied, used in the accessible name: "Copy path /schedules". */
  noun?: string;
  testId?: string;
}

/**
 * Small "Copy" affordance for a value that users need somewhere else.
 *
 * Accessibility: the accessible name always contains the visible text ("Copy" /
 * "Copied" / "Copy failed"), so voice-control users can still say what they see, and
 * the outcome is announced through a polite live region instead of relying on the
 * colour change alone.
 */
export function CopyButton({ value, noun = 'path', testId = 'copy-path' }: CopyButtonProps) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const timerRef = useRef<number | null>(null);

  // A new value invalidates the previous feedback.
  useEffect(() => {
    setStatus('idle');
  }, [value]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  async function handleCopy() {
    const copied = await writeToClipboard(value);

    setStatus(copied ? 'copied' : 'failed');

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setStatus('idle'), FEEDBACK_MS);
  }

  // The accessible name always starts with the visible text (WCAG 2.5.3, "Label in
  // Name"), so voice-control users can say exactly what the button shows.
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
