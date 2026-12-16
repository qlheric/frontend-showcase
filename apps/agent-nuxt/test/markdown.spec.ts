import { describe, expect, it } from 'vitest';
import { renderMarkdown, renderMarkdownSync, sanitizeHtml } from '~/lib/markdown';

function dom(html: string): HTMLDivElement {
  const container = document.createElement('div');
  container.innerHTML = html;
  return container;
}

describe('sanitizeHtml', () => {
  it('removes script elements, event handlers and javascript: URLs', () => {
    const dirty =
      '<p>ok</p><script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">bad</a>';
    const clean = sanitizeHtml(dirty);
    const container = dom(clean);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')?.hasAttribute('onerror')).toBe(false);
    expect(container.querySelector('a')?.getAttribute('href') ?? '').not.toContain('javascript:');
    expect(container.querySelector('p')?.textContent).toBe('ok');
  });

  it('keeps target on links so the configured rel is not stripped', () => {
    const clean = sanitizeHtml('<a href="https://example.com" target="_blank" rel="noopener">x</a>');
    const link = dom(clean).querySelector('a');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener');
  });

  it('forbids form controls even if they appear in sanitized output', () => {
    const clean = sanitizeHtml('<form><input value="x"><button>go</button></form><p>safe</p>');
    const container = dom(clean);
    expect(container.querySelector('form')).toBeNull();
    expect(container.querySelector('input')).toBeNull();
    expect(container.querySelector('button')).toBeNull();
    expect(container.querySelector('p')?.textContent).toBe('safe');
  });
});

describe('renderMarkdownSync', () => {
  it('renders headings, emphasis, lists and tables', () => {
    const html = renderMarkdownSync(
      ['# 标题', '', '正文 **加粗**', '', '- 一', '- 二', '', '| 列 A | 列 B |', '| --- | --- |', '| 1 | 2 |'].join(
        '\n',
      ),
    );
    const container = dom(html);
    expect(container.querySelector('h1')?.textContent).toBe('标题');
    expect(container.querySelector('strong')?.textContent).toBe('加粗');
    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('table')).not.toBeNull();
  });

  it('escapes raw HTML instead of rendering it', () => {
    const html = renderMarkdownSync('<img src=x onerror="alert(1)">\n\n<script>alert(2)</script>');
    const container = dom(html);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror="alert(1)">');
  });

  it('adds safe link attributes and drops javascript: links', () => {
    const html = renderMarkdownSync('[文档](https://example.com/docs)');
    const link = dom(html).querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.com/docs');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer nofollow');

    const unsafe = renderMarkdownSync('[点我](javascript:alert(1))');
    const container = dom(unsafe);
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toContain('点我');
  });

  it('renders fenced code as escaped plain blocks with a sanitized language tag', () => {
    const html = renderMarkdownSync('```ts\nconst a = 1 < 2 && "<tag>";\n```');
    const container = dom(html);
    const pre = container.querySelector('pre.md-plain');
    expect(pre).not.toBeNull();
    expect(pre?.getAttribute('data-lang')).toBe('ts');
    expect(pre?.querySelector('code')?.className).toBe('language-ts');
    expect(pre?.textContent?.trim()).toBe('const a = 1 < 2 && "<tag>";');
    expect(container.querySelector('tag')).toBeNull();
  });

  it('strips an unsafe language token from fences', () => {
    const html = renderMarkdownSync('```"><script>alert(1)</script>\ncode\n```');
    const pre = dom(html).querySelector('pre.md-plain');
    expect(pre?.getAttribute('data-lang')).not.toContain('<');
    expect(dom(html).querySelector('script')).toBeNull();
  });
});

describe('renderMarkdown', () => {
  it('calls the injected highlighter with decoded code and swaps the placeholder', async () => {
    const calls: { code: string; lang: string }[] = [];
    const html = await renderMarkdown('```js\nconst n = 1;\n```\n\n说明', {
      highlight: (code, lang) => {
        calls.push({ code, lang });
        return `<pre class="shiki"><code>${code.trim()}</code></pre>`;
      },
    });
    expect(calls).toEqual([{ code: 'const n = 1;\n', lang: 'js' }]);
    expect(html).toContain('<pre class="shiki">');
    expect(html).not.toContain('data-md-code');
    expect(html).toContain('说明');
  });

  it('sanitizes highlighter output before returning it', async () => {
    const html = await renderMarkdown('```html\n<b>x</b>\n```', {
      highlight: () =>
        '<pre class="shiki"><span>safe</span><script>alert("xss")</script><img src=x onerror="alert(1)"></pre>',
    });
    expect(html).toContain('<pre class="shiki">');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('alert(');
    expect(html).not.toContain('onerror');
    const container = dom(html);
    expect(container.querySelector('script')).toBeNull();
    // The inert <img> tag itself is allowed; only its event handler is removed.
    expect(container.querySelector('img')?.hasAttribute('onerror')).toBe(false);
  });

  it('falls back to an escaped plain block when the highlighter throws', async () => {
    const html = await renderMarkdown('```ts\nconst a = "<x>";\n```', {
      highlight: () => {
        throw new Error('highlighter unavailable');
      },
    });
    const pre = dom(html).querySelector('pre.md-plain');
    expect(pre).not.toBeNull();
    expect(pre?.textContent?.trim()).toBe('const a = "<x>";');
  });

  it('returns markup without needing the highlighter when there are no fenced blocks', async () => {
    const html = await renderMarkdown('# 标题\n\n**内容**', {
      highlight: () => {
        throw new Error('should not be called');
      },
    });
    expect(html).toContain('<h1>标题</h1>');
    expect(html).toContain('<strong>内容</strong>');
  });

  it(
    'highlights a fenced block through the bundled Shiki highlighter with dual themes',
    async () => {
      const html = await renderMarkdown('```typescript\nconst answer: number = 42;\n```');
      const container = dom(html);
      const pre = container.querySelector('pre.shiki');
      expect(pre).not.toBeNull();
      expect(html).toContain('--shiki-dark');
      expect(pre?.textContent).toContain('const answer: number = 42;');
      expect(container.querySelector('script')).toBeNull();
    },
    20_000,
  );
});
