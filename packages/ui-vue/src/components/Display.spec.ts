import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import Card from './Card.vue';
import Tabs from './Tabs.vue';
import Badge from './Badge.vue';
import Avatar from './Avatar.vue';
import Tooltip from './Tooltip.vue';
import { expectNoSeriousA11yViolations } from '../test/a11y';

describe('UiCard', () => {
  it('renders title, subtitle and body', () => {
    const wrapper = mount(Card, {
      props: { title: '今日概览', subtitle: '实时数据' },
      slots: { default: '<p>内容</p>' },
    });
    expect(wrapper.find('.ui-card__title').text()).toBe('今日概览');
    expect(wrapper.find('.ui-card__subtitle').text()).toBe('实时数据');
    expect(wrapper.find('.ui-card__body').text()).toContain('内容');
  });

  it('renders header and footer slots', () => {
    const wrapper = mount(Card, {
      slots: { header: '<span>自定义头</span>', footer: '<span>底部</span>' },
    });
    expect(wrapper.find('.ui-card__header').text()).toContain('自定义头');
    expect(wrapper.find('.ui-card__footer').text()).toContain('底部');
  });

  it('supports padding and polymorphic tags', () => {
    const wrapper = mount(Card, { props: { padding: 'lg', as: 'article', bordered: false } });
    expect(wrapper.element.tagName).toBe('ARTICLE');
    expect(wrapper.classes()).toContain('ui-card--pad-lg');
    expect(wrapper.classes()).not.toContain('is-bordered');
  });

  it('marks interactive cards', () => {
    const wrapper = mount(Card, { props: { interactive: true } });
    expect(wrapper.classes()).toContain('is-interactive');
  });
});

describe('UiTabs', () => {
  const items = [
    { value: 'overview', label: '概览' },
    { value: 'detail', label: '明细', badge: 3 },
    { value: 'disabled', label: '禁用', disabled: true },
  ];

  it('renders one trigger per item', () => {
    const wrapper = mount(Tabs, { props: { items, modelValue: 'overview' } });
    const triggers = wrapper.findAll('[role="tab"]');
    expect(triggers).toHaveLength(3);
    expect(triggers[1]!.text()).toContain('明细');
    expect(wrapper.find('.ui-tabs__badge').text()).toBe('3');
  });

  it('shows the active panel only', () => {
    const wrapper = mount(Tabs, {
      props: { items, modelValue: 'overview' },
      slots: { 'panel-overview': '<p>概览内容</p>', 'panel-detail': '<p>明细内容</p>' },
    });
    const panels = wrapper.findAll('[role="tabpanel"]');
    const visible = panels.filter((panel) => panel.attributes('data-state') === 'active');
    expect(visible).toHaveLength(1);
    expect(visible[0]!.text()).toContain('概览内容');
  });

  it('emits update:modelValue when another tab is clicked', async () => {
    const wrapper = mount(Tabs, { props: { items, modelValue: 'overview' } });
    // Reka activates tabs on `mousedown` (left button, no ctrl), not on `click`.
    await wrapper.findAll('[role="tab"]')[1]!.trigger('mousedown');
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['detail']);
  });

  it('does not activate a disabled tab', async () => {
    const wrapper = mount(Tabs, { props: { items, modelValue: 'overview' } });
    await wrapper.findAll('[role="tab"]')[2]!.trigger('mousedown');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('activates a tab with the keyboard', async () => {
    const wrapper = mount(Tabs, { props: { items, modelValue: 'overview' } });
    await wrapper.findAll('[role="tab"]')[1]!.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['detail']);
  });

  it('labels the tab list', () => {
    const wrapper = mount(Tabs, { props: { items, ariaLabel: '订单视图' } });
    expect(wrapper.find('[role="tablist"]').attributes('aria-label')).toBe('订单视图');
  });

  it('has no serious accessibility violations', async () => {
    const wrapper = mount(Tabs, {
      props: { items, modelValue: 'overview', ariaLabel: '订单视图' },
      slots: { 'panel-overview': '<p>内容</p>' },
      attachTo: document.body,
    });
    await expectNoSeriousA11yViolations(wrapper.element);
    wrapper.unmount();
  });
});

describe('UiBadge', () => {
  it('applies tone and variant modifiers', () => {
    const wrapper = mount(Badge, {
      props: { tone: 'success', variant: 'solid', size: 'sm' },
      slots: { default: '已完成' },
    });
    expect(wrapper.text()).toContain('已完成');
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['ui-badge--success', 'ui-badge--solid', 'ui-badge--sm']),
    );
  });

  it('renders a decorative dot', () => {
    const wrapper = mount(Badge, { props: { dot: true }, slots: { default: '在线' } });
    expect(wrapper.find('.ui-badge__dot').attributes('aria-hidden')).toBe('true');
  });
});

describe('UiAvatar', () => {
  it('falls back to initials derived from alt text', () => {
    const wrapper = mount(Avatar, { props: { alt: 'Ada Lovelace' } });
    expect(wrapper.text()).toBe('AL');
  });

  it('uses an explicit fallback string', () => {
    const wrapper = mount(Avatar, { props: { fallback: '运营' } });
    expect(wrapper.text()).toBe('运营');
  });

  it('renders a question mark when nothing is provided', () => {
    const wrapper = mount(Avatar);
    expect(wrapper.text()).toBe('?');
  });

  it('applies size and shape modifiers', () => {
    const wrapper = mount(Avatar, { props: { size: 'lg', shape: 'square', alt: 'X' } });
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['ui-avatar--lg', 'ui-avatar--square']),
    );
  });

  it('renders the fallback immediately when an image delay is disabled', () => {
    const wrapper = mount(Avatar, {
      props: { src: 'https://example.com/a.png', alt: 'Ada Lovelace', fallbackDelay: 0 },
    });
    expect(wrapper.text()).toBe('AL');
  });
});

describe('UiTooltip', () => {
  it('renders the trigger and keeps the tooltip closed initially', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '复制订单号' },
      slots: { default: '<button type="button">复制</button>' },
      attachTo: document.body,
    });
    expect(wrapper.find('button').text()).toBe('复制');
    expect(document.querySelector('.ui-tooltip__content')).toBeNull();
    wrapper.unmount();
  });

  it('keeps the trigger accessible', async () => {
    const wrapper = mount(Tooltip, {
      props: { content: '说明' },
      slots: { default: '<button type="button">操作</button>' },
      attachTo: document.body,
    });
    await expectNoSeriousA11yViolations(wrapper.element);
    wrapper.unmount();
  });
});
