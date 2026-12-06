import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * WCAG 2.2 AA-oriented guard for the design tokens.
 *
 * The palette lives in one place (`src/app/globals.scss`), so the cheapest way to
 * keep both themes accessible is to check the raw tokens instead of every component:
 *   · body/secondary/inactive text and method badges: >= 4.5:1 (AA normal text)
 *   · input boundaries and status dots: >= 3:1 (AA non-text contrast)
 *
 * Values are also verified against the page background, not just the card surface,
 * because the sidebar and headers sit directly on it.
 */
type Rgb = [number, number, number];

const css = readFileSync(path.join(process.cwd(), 'src/app/globals.scss'), 'utf8');

function tokenBlock(marker: string): string {
  const start = css.indexOf(marker);
  if (start < 0) throw new Error(`Token block not found: ${marker}`);

  const open = css.indexOf('{', start);
  let depth = 0;

  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    else if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, index);
    }
  }

  throw new Error(`Unbalanced block: ${marker}`);
}

function readTokens(block: string): Record<string, string> {
  const tokens: Record<string, string> = {};

  for (const match of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) {
    const name = match[1];
    const value = match[2];
    if (name && value) tokens[name] = value.trim();
  }

  return tokens;
}

function hexToRgb(value: string): Rgb | null {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  const hex = match?.[1];
  if (!hex) return null;

  const expanded =
    hex.length === 3
      ? hex
          .split('')
          .map((char) => char + char)
          .join('')
      : hex;
  const int = Number.parseInt(expanded, 16);

  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

function rgbaToRgb(value: string): { rgb: Rgb; alpha: number } | null {
  const match = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(
    value.trim(),
  );
  if (!match) return null;

  return {
    rgb: [Number(match[1]), Number(match[2]), Number(match[3])],
    alpha: match[4] ? Number(match[4]) : 1,
  };
}

function blend(foreground: Rgb, background: Rgb, alpha: number): Rgb {
  return foreground.map((channel, index) =>
    Math.round(channel * alpha + background[index]! * (1 - alpha)),
  ) as Rgb;
}

/** Resolves a token (hex or rgba) to an opaque colour over a background. */
function solid(value: string, background: Rgb): Rgb {
  const hex = hexToRgb(value);
  if (hex) return hex;

  const rgba = rgbaToRgb(value);
  if (rgba) return blend(rgba.rgb, background, rgba.alpha);

  throw new Error(`Unsupported colour value: ${value}`);
}

function relativeLuminance([r, g, b]: Rgb): number {
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const first = relativeLuminance(a);
  const second = relativeLuminance(b);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);

  return (lighter + 0.05) / (darker + 0.05);
}

const THEMES = {
  light: readTokens(tokenBlock(':root {')),
  dark: readTokens(tokenBlock('@media (prefers-color-scheme: dark)')),
};

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

const TEXT_PAIRS: [string, string][] = [
  ['text', 'surface'],
  ['text', 'surface-muted'],
  ['text', 'bg'],
  ['text-muted', 'surface'],
  ['text-muted', 'bg'],
  ['text-faint', 'surface'],
  ['text-faint', 'surface-muted'],
  ['text-faint', 'bg'],
  ['accent', 'surface'],
  ['accent-strong', 'accent-soft'],
  ['accent-contrast', 'accent'],
  ['danger', 'surface'],
];

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

describe('design tokens', () => {
  it('defines both themes and the tokens the checks rely on', () => {
    for (const theme of Object.values(THEMES)) {
      for (const token of [
        'surface',
        'bg',
        'text',
        'text-muted',
        'text-faint',
        'accent',
        'accent-strong',
        'accent-soft',
        'accent-contrast',
        'danger',
        'border-input',
        'success',
        ...METHODS.map((method) => `method-${method}`),
      ]) {
        expect(theme, `missing --${token}`).toHaveProperty(token);
      }
    }
  });

  for (const [themeName, tokens] of Object.entries(THEMES)) {
    describe(`${themeName} theme`, () => {
      const surface = hexToRgb(tokens.surface ?? '');
      if (!surface) throw new Error(`${themeName} surface must be a hex colour`);

      it.each(TEXT_PAIRS)('%s on %s meets AA text contrast', (foreground, background) => {
        const backgroundRgb = solid(tokens[background]!, surface);
        const foregroundRgb = solid(tokens[foreground]!, backgroundRgb);

        expect(contrast(foregroundRgb, backgroundRgb)).toBeGreaterThanOrEqual(AA_TEXT);
      });

      it.each(METHODS)('%s badge text meets AA on the surface and its own tint', (method) => {
        const color = solid(tokens[`method-${method}`]!, surface);
        const tintedBackground = blend(color, surface, 0.12);

        expect(contrast(color, surface)).toBeGreaterThanOrEqual(AA_TEXT);
        expect(contrast(color, tintedBackground)).toBeGreaterThanOrEqual(AA_TEXT);
      });

      it('keeps input boundaries above the 3:1 non-text requirement', () => {
        expect(contrast(solid(tokens['border-input']!, surface), surface)).toBeGreaterThanOrEqual(
          AA_NON_TEXT,
        );
      });

      it('keeps the success indicator visible (non-text contrast)', () => {
        expect(contrast(solid(tokens.success!, surface), surface)).toBeGreaterThanOrEqual(
          AA_NON_TEXT,
        );
      });
    });
  }
});
