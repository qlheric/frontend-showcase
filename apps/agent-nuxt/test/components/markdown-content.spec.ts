import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import MarkdownContent from '~/components/MarkdownContent.vue';

describe('MarkdownContent', () => {
  it('renders markdown and re-renders when the source changes', async () => {
    const wrapper = mount(MarkdownContent, {
      props: { source: '# 标题\n\n正文 **加粗**' },
    });
    await flushPromises();

    expect(wrapper.get('h1').text()).toBe('标题');
    expect(wrapper.get('strong').text()).toBe('加粗');

    await wrapper.setProps({ source: '## 新标题\n\n- 项一\n- 项二' });
    await flushPromises();

    expect(wrapper.find('h1').exists()).toBe(false);
    expect(wrapper.get('h2').text()).toBe('新标题');
    expect(wrapper.findAll('li')).toHaveLength(2);
  });

  it('sanitizes dangerous markup before inserting it into the DOM', async () => {
    const wrapper = mount(MarkdownContent, {
      props: {
        source: [
          '<img src=x onerror="window.__xss=1">',
          '',
          '<script>window.__xss=2</script>',
          '',
          '[点我](javascript:alert(1))',
          '',
          '[安全链接](https://example.com/docs)',
          '',
          '**安全内容**',
        ].join('\n'),
      },
    });
    await flushPromises();

    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.find('script').exists()).toBe(false);
    expect(wrapper.find('[onerror]').exists()).toBe(false);
    expect(wrapper.find('a[href^="javascript"]').exists()).toBe(false);

    const link = wrapper.get('a');
    expect(link.attributes('href')).toBe('https://example.com/docs');
    expect(link.attributes('target')).toBe('_blank');
    expect(link.attributes('rel')).toBe('noopener noreferrer nofollow');
    expect(wrapper.get('strong').text()).toBe('安全内容');
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();
  });

  it('escapes raw HTML from the source instead of rendering it', async () => {
    const wrapper = mount(MarkdownContent, {
      props: { source: '<img src=x onerror="alert(1)">\n\n<div>block</div>' },
    });
    await flushPromises();

    expect(wrapper.find('img').exists()).toBe(false);
    expect(wrapper.html()).not.toContain('<div>block</div>');
    expect(wrapper.html()).toContain('&lt;div&gt;block&lt;/div&gt;');
    expect(wrapper.text()).toContain('<img src=x onerror="alert(1)">');
  });

  it(
    'upgrades a fenced code block to Shiki-highlighted markup',
    async () => {
      const wrapper = mount(MarkdownContent, {
        props: { source: '```ts\nconst total = 42;\n```' },
      });

      // The synchronous render shows an escaped plain block immediately.
      expect(wrapper.find('pre.md-plain').exists()).toBe(true);
      expect(wrapper.get('pre.md-plain').text()).toContain('const total = 42;');

      await vi.waitFor(
        () => {
          expect(wrapper.find('pre.shiki').exists()).toBe(true);
        },
        { timeout: 18_000 },
      );
      expect(wrapper.get('pre.shiki').text()).toContain('const total = 42;');
      expect(wrapper.find('pre.md-plain').exists()).toBe(false);
    },
    25_000,
  );
});
