import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { describe, expect, it } from 'vitest';
import ChatComposer from '~/components/ChatComposer.vue';

describe('ChatComposer', () => {
  it('only enables send for non-empty drafts and emits trimmed text on submit', async () => {
    const wrapper = mount(ChatComposer);
    const textarea = wrapper.get('textarea');
    const submit = wrapper.get('button[type="submit"]');

    expect(textarea.attributes('id')).toBe('chat-composer-input');
    expect(wrapper.get('label').attributes('for')).toBe('chat-composer-input');
    expect(submit.attributes('disabled')).toBeDefined();

    await textarea.setValue('   \n ');
    expect(submit.attributes('disabled')).toBeDefined();

    await textarea.setValue('  设计一个工作流  ');
    expect(submit.attributes('disabled')).toBeUndefined();

    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('send')).toEqual([['设计一个工作流']]);
    expect((textarea.element as HTMLTextAreaElement).value).toBe('');
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined();
  });

  it('sends on Enter and keeps Shift+Enter as a newline', async () => {
    const wrapper = mount(ChatComposer);
    const textarea = wrapper.get('textarea');

    await textarea.setValue('第一条消息');
    await textarea.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('send')).toEqual([['第一条消息']]);
    expect((textarea.element as HTMLTextAreaElement).value).toBe('');

    await textarea.setValue('需要换行');
    await textarea.trigger('keydown', { key: 'Enter', shiftKey: true });
    expect(wrapper.emitted('send')).toHaveLength(1);
    expect((textarea.element as HTMLTextAreaElement).value).toBe('需要换行');

    // A keydown that is not Enter must not submit either.
    await textarea.trigger('keydown', { key: 'a' });
    expect(wrapper.emitted('send')).toHaveLength(1);
  });

  it('does not submit while an IME composition is in progress', async () => {
    const wrapper = mount(ChatComposer);
    const textarea = wrapper.get('textarea');
    await textarea.setValue('pinyin');

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    Object.defineProperty(event, 'isComposing', { value: true });
    textarea.element.dispatchEvent(event);
    await nextTick();

    expect(wrapper.emitted('send')).toBeUndefined();
    expect(event.defaultPrevented).toBe(false);
  });

  it('shows the stop button while streaming and emits stop', async () => {
    const wrapper = mount(ChatComposer, { props: { streaming: true } });

    expect(wrapper.find('button[type="submit"]').exists()).toBe(false);
    const stop = wrapper.get('button[aria-label="停止生成"]');
    expect(stop.text()).toContain('停止');

    await wrapper.get('textarea').setValue('排队中的消息');
    await wrapper.get('textarea').trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('send')).toBeUndefined();

    await stop.trigger('click');
    expect(wrapper.emitted('stop')).toHaveLength(1);
  });

  it('disables the textarea when the disabled prop is set', () => {
    const wrapper = mount(ChatComposer, { props: { disabled: true } });
    expect(wrapper.get('textarea').attributes('disabled')).toBeDefined();
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined();
  });
});
