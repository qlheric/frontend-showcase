import { escapeHtml } from './html';

export type CodeHighlighter = (code: string, lang: string) => string | Promise<string>;

/** Languages bundled into the fine-grained Shiki build (lazy, client-only). */
const LANG_ALIASES: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  md: 'markdown',
  yml: 'yaml',
  py: 'python',
  jsonc: 'json',
  scss: 'css',
};

const KNOWN_LANGS = new Set([
  'typescript',
  'javascript',
  'json',
  'bash',
  'vue',
  'html',
  'css',
  'python',
  'markdown',
  'yaml',
  'sql',
]);

function normaliseLang(raw: string): string | null {
  const first = raw.trim().toLowerCase().split(/\s+/)[0] ?? '';
  const cleaned = first.replace(/[^a-z0-9+#.-]/g, '');
  if (!cleaned) return null;
  const mapped = LANG_ALIASES[cleaned] ?? cleaned;
  return KNOWN_LANGS.has(mapped) ? mapped : null;
}

function plainBlock(code: string, lang: string): string {
  const safeLang = lang.replace(/[^a-z0-9+#.-]/g, '');
  const langAttr = safeLang ? ` data-lang="${safeLang}"` : '';
  const codeClass = safeLang ? ` class="language-${safeLang}"` : '';
  return `<pre class="md-plain"${langAttr}><code${codeClass}>${escapeHtml(code)}</code></pre>\n`;
}

type CoreHighlighter = Awaited<ReturnType<typeof loadHighlighter>>;
let highlighterPromise: Promise<CoreHighlighter> | null = null;

async function loadHighlighter() {
  const [core, engine, typescript, javascript, json, bash, vue, html, css, python, markdown, yaml, sql, dark, light] =
    await Promise.all([
      import('shiki/core'),
      import('shiki/engine/javascript'),
      import('shiki/langs/typescript.mjs'),
      import('shiki/langs/javascript.mjs'),
      import('shiki/langs/json.mjs'),
      import('shiki/langs/bash.mjs'),
      import('shiki/langs/vue.mjs'),
      import('shiki/langs/html.mjs'),
      import('shiki/langs/css.mjs'),
      import('shiki/langs/python.mjs'),
      import('shiki/langs/markdown.mjs'),
      import('shiki/langs/yaml.mjs'),
      import('shiki/langs/sql.mjs'),
      import('shiki/themes/github-dark.mjs'),
      import('shiki/themes/github-light.mjs'),
    ]);

  return core.createHighlighterCore({
    themes: [dark.default, light.default],
    langs: [
      typescript.default,
      javascript.default,
      json.default,
      bash.default,
      vue.default,
      html.default,
      css.default,
      python.default,
      markdown.default,
      yaml.default,
      sql.default,
    ],
    // The JavaScript regex engine avoids shipping / fetching the Oniguruma WASM
    // binary, which keeps the client bundle self-contained (no external requests).
    engine: engine.createJavaScriptRegexEngine(),
  });
}

/**
 * Load the shared Shiki highlighter lazily and return a sync `CodeHighlighter`.
 * Output uses dual themes (`github-light` / `github-dark`) via CSS variables
 * (`--shiki-light`, `--shiki-dark`), so theme switching needs no re-highlight.
 */
export async function getShikiHighlighter(): Promise<CodeHighlighter> {
  if (!highlighterPromise) {
    highlighterPromise = loadHighlighter().catch((error: unknown) => {
      highlighterPromise = null;
      throw error;
    });
  }
  const highlighter = await highlighterPromise;
  return (code, lang) => {
    const normalised = normaliseLang(lang);
    if (!normalised) return plainBlock(code, lang);
    try {
      return highlighter.codeToHtml(code, {
        lang: normalised,
        themes: { light: 'github-light', dark: 'github-dark' },
        defaultColor: false,
      });
    } catch {
      return plainBlock(code, lang);
    }
  };
}
