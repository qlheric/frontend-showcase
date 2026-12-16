import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ToolCallCard from '~/components/ToolCallCard.vue';
import type { ToolCall } from '#shared/chat';

function makeCall(overrides: Partial<ToolCall> = {}): ToolCall {
  return {
    id: 'call_1',
    name: 'search_docs',
    arguments: { query: '工单分流', topK: 3 },
    status: 'success',
    result: '命中 3 篇文档',
    durationMs: 286,
    ...overrides,
  };
}

describe('ToolCallCard', () => {
  it('renders a collapsed summary with name, label, args, duration and status', () => {
    const wrapper = mount(ToolCallCard, { props: { call: makeCall() } });
    const toggle = wrapper.get('button.tool-call__toggle');

    expect(wrapper.get('.tool-call').attributes('data-status')).toBe('success');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(toggle.text()).toContain('search_docs');
    expect(toggle.text()).toContain('检索知识库');
    expect(toggle.text()).toContain('query: 工单分流');
    expect(toggle.text()).toContain('286ms');
    expect(toggle.text()).toContain('已完成');

    const panelId = toggle.attributes('aria-controls');
    expect(panelId).toBeTruthy();
    const panel = wrapper.get(`#${panelId}`);
    expect((panel.element as HTMLElement).style.display).toBe('none');
    expect(panel.text()).toContain('"topK": 3');
    expect(panel.text()).toContain('命中 3 篇文档');
  });

  it('expands and collapses the arguments/result panel on click', async () => {
    const wrapper = mount(ToolCallCard, { props: { call: makeCall() } });
    const toggle = wrapper.get('button.tool-call__toggle');
    const panel = wrapper.get(`#${toggle.attributes('aria-controls')}`);

    await toggle.trigger('click');
    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect((panel.element as HTMLElement).style.display).toBe('');
    expect(panel.text()).toContain('参数');
    expect(panel.text()).toContain('结果');
    expect(panel.text()).toContain('"query": "工单分流"');

    await toggle.trigger('click');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect((panel.element as HTMLElement).style.display).toBe('none');
  });

  it('shows a pending state and a no-arguments summary while running', async () => {
    const wrapper = mount(ToolCallCard, {
      props: { call: makeCall({ arguments: {}, status: 'running', result: undefined, durationMs: undefined }) },
    });
    const toggle = wrapper.get('button.tool-call__toggle');
    expect(toggle.text()).toContain('无参数');
    expect(toggle.text()).toContain('运行中');
    expect(wrapper.get('.tool-call').classes()).toContain('tool-call--running');

    await toggle.trigger('click');
    const panel = wrapper.get(`#${toggle.attributes('aria-controls')}`);
    expect(panel.text()).toContain('等待工具返回…');
    expect(panel.text()).not.toContain('结果');
  });

  it('auto-expands when the call transitions to an error', async () => {
    const wrapper = mount(ToolCallCard, {
      props: { call: makeCall({ status: 'running', result: undefined }) },
    });
    const toggle = wrapper.get('button.tool-call__toggle');
    expect(toggle.attributes('aria-expanded')).toBe('false');

    await wrapper.setProps({
      call: makeCall({ status: 'error', result: '429 Too Many Requests' }),
    });

    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect(wrapper.get('.tool-call').classes()).toContain('tool-call--error');
    expect(toggle.text()).toContain('失败');
    const panel = wrapper.get(`#${toggle.attributes('aria-controls')}`);
    expect((panel.element as HTMLElement).style.display).toBe('');
    expect(panel.text()).toContain('429 Too Many Requests');
  });

  it('falls back to the raw tool name and truncates long argument values', () => {
    const wrapper = mount(ToolCallCard, {
      props: {
        call: makeCall({
          name: 'custom_tool',
          arguments: { query: 'x'.repeat(60) },
          status: 'success',
        }),
      },
    });
    const text = wrapper.get('button.tool-call__toggle').text();
    expect(text).toContain('custom_tool');
    expect(text).toContain('…');
    expect(text).not.toContain('x'.repeat(30));
  });
});
