/**
 * Markdown rendering pipeline:
 *
 *   markdown-it (html: false) → placeholder for fenced code
 *     → DOMPurify sanitize → Shiki highlight → DOMPurify sanitize again → DOM
 *
 * Every string returned by these helpers is sanitized with DOMPurify before it
 * is assigned through `v-html`. On the server (no DOM) the helpers return an
 * empty string, so callers never render unsanitized markup during SSR.
 */
import MarkdownIt from 'markdown-it';
import DOMPurify, { type Config as PurifyConfig } from 'dompurify';
import { escapeHtml } from './html';
import { getShikiHighlighter, type CodeHighlighter } from './shiki';

export type { CodeHighlighter };

const SANITIZE_CONFIG: PurifyConfig = {
  USE_PROFILES: { html: true },
  ADD_ATTR: ['target'],
  FORBID_TAGS: [
    'style',
    'form',
    'input',
    'textarea',
    'select',
    'option',
    'button',
    'iframe',
    'object',
    'embed',
    'link',
    'meta',
  ],
};

type MarkdownItInstance = InstanceType<typeof MarkdownIt>;

type Purifier = { sanitize: (dirty: string, config?: PurifyConfig) => string; isSupported?: boolean };

let cachedPurifier: Purifier | null = null;

function getPurifier(): Purifier | null {
  if (typeof window === 'undefined') return null;
  if (cachedPurifier) return cachedPurifier;
  // In the browser DOMPurify's default export is an instance bound to the
  // current window (`isSupported === true`). When the module was first
  // evaluated without a window (SSR or a test worker before DOM globals), the
  // export is the factory function, which also exposes a non-functional
  // `.sanitize`; bind it to the current window instead of trusting it.
  const candidate = DOMPurify as unknown as Purifier & ((win: Window) => Purifier);
  if (candidate.isSupported && typeof candidate.sanitize === 'function') {
    cachedPurifier = candidate;
  } else if (typeof candidate === 'function') {
    const instance = candidate(window);
    if (instance.isSupported) cachedPurifier = instance;
  }
  return cachedPurifier;
}

/** Sanitize an HTML string with DOMPurify. Falls back to escaped text without a DOM. */
export function sanitizeHtml(dirty: string): string {
  const purifier = getPurifier();
  if (!purifier) return escapeHtml(dirty);
  return purifier.sanitize(dirty, SANITIZE_CONFIG);
}

function normaliseLang(raw: string): string {
  const first = raw.trim().toLowerCase().split(/\s+/)[0] ?? '';
  return first.replace(/[^a-z0-9+#.-]/g, '');
}

function plainFence(lang: string, code: string): string {
  const safeLang = normaliseLang(lang);
  const langAttr = safeLang ? ` data-lang="${safeLang}"` : '';
  const classAttr = safeLang ? ` class="language-${safeLang}"` : '';
  return `<pre class="md-plain"${langAttr}><code${classAttr}>${escapeHtml(code)}</code></pre>\n`;
}

function placeholderFence(lang: string, code: string): string {
  const safeLang = normaliseLang(lang);
  // `encodeURIComponent` keeps quotes/angle brackets out of the attribute value,
  // so the placeholder survives DOMPurify and can be swapped after highlighting.
  return `<div class="md-code" data-md-code="1" data-lang="${safeLang}" data-code="${encodeURIComponent(code)}"></div>\n`;
}

function configure(md: MarkdownItInstance): MarkdownItInstance {
  md.set({ html: false, linkify: true, breaks: false, typographer: false });

  const defaultLinkOpen = md.renderer.rules.link_open;
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    if (token) {
      token.attrSet('target', '_blank');
      token.attrSet('rel', 'noopener noreferrer nofollow');
    }
    if (defaultLinkOpen) return defaultLinkOpen(tokens, idx, options, env, self);
    return self.renderToken(tokens, idx, options);
  };
  return md;
}

const mdPlain = configure(new MarkdownIt());
mdPlain.renderer.rules.fence = (tokens, idx) => {
  const token = tokens[idx];
  const info = (token?.info ?? '').trim();
  const lang = info.split(/\s+/)[0] ?? '';
  return plainFence(lang, token?.content ?? '');
};

const mdPlaceholder = configure(new MarkdownIt());
mdPlaceholder.renderer.rules.fence = (tokens, idx) => {
  const token = tokens[idx];
  const info = (token?.info ?? '').trim();
  const lang = info.split(/\s+/)[0] ?? '';
  return placeholderFence(lang, token?.content ?? '');
};

const PLACEHOLDER_RE = /<div\b([^>]*)><\/div>/g;

function readAttr(attrs: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(attrs);
  return match?.[1];
}

/**
 * Synchronous, sanitized render without syntax highlighting. Safe to call on
 * every streamed token; code blocks are escaped plain `<pre>` blocks.
 */
export function renderMarkdownSync(source: string): string {
  if (typeof window === 'undefined') return '';
  return sanitizeHtml(mdPlain.render(source));
}

export interface RenderMarkdownOptions {
  /** Override the Shiki highlighter (used by tests and custom themes). */
  highlight?: CodeHighlighter;
}

/**
 * Asynchronous, sanitized render with Shiki highlighting. Falls back to the
 * synchronous plain render if the highlighter cannot be loaded.
 */
export async function renderMarkdown(
  source: string,
  options: RenderMarkdownOptions = {},
): Promise<string> {
  if (typeof window === 'undefined') return '';
  const sanitized = sanitizeHtml(mdPlaceholder.render(source));

  const matches = [...sanitized.matchAll(PLACEHOLDER_RE)].filter(
    (match) => readAttr(match[1] ?? '', 'data-md-code') === '1',
  );
  if (matches.length === 0) return sanitized;

  let highlighter = options.highlight;
  if (!highlighter) {
    try {
      highlighter = await getShikiHighlighter();
    } catch {
      return renderMarkdownSync(source);
    }
  }

  const rendered = await Promise.all(
    matches.map(async (match) => {
      const attrs = match[1] ?? '';
      const lang = readAttr(attrs, 'data-lang') ?? '';
      const rawCode = readAttr(attrs, 'data-code') ?? '';
      let code = '';
      try {
        code = decodeURIComponent(rawCode);
      } catch {
        code = '';
      }
      try {
        return await highlighter(code, lang);
      } catch {
        return plainFence(lang, code);
      }
    }),
  );

  let output = '';
  let cursor = 0;
  matches.forEach((match, index) => {
    const start = match.index ?? 0;
    output += sanitized.slice(cursor, start);
    output += rendered[index] ?? '';
    cursor = start + match[0].length;
  });
  output += sanitized.slice(cursor);

  // Highlighted markup is sanitized again before it can reach the DOM.
  return sanitizeHtml(output);
}
