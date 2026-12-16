import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import type { ChatMessage as ChatMessageRecord, Conversation, ToolCall } from '#shared/chat';
import ChatComposer from '~/components/ChatComposer.vue';
import ChatMessage from '~/components/ChatMessage.vue';
import ChatSidebar from '~/components/ChatSidebar.vue';
import LandingPreview from '~/components/LandingPreview.vue';
import RunTimeline from '~/components/RunTimeline.vue';
import ThemeToggle from '~/components/ThemeToggle.vue';
import ToolCallCard from '~/components/ToolCallCard.vue';
import WorkflowInspector from '~/components/WorkflowInspector.vue';
import {
  createDefaultGraph,
  getWorkflowIssues,
  planWorkflowRun,
  type RunTraceStep,
  type WorkflowNode,
} from '~/lib/workflow';
import { expectNoSeriousA11yViolations } from './helpers/a11y';

const mounted: { unmount: () => void }[] = [];

function track<T extends { unmount: () => void }>(wrapper: T): T {
  mounted.push(wrapper);
  return wrapper;
}

beforeEach(() => {
  setActivePinia(createPinia());
  document.body.innerHTML = '';
});

afterEach(() => {
  while (mounted.length > 0) mounted.pop()?.unmount();
  document.body.innerHTML = '';
});

const doneToolCall: ToolCall = {
  id: 'call_1',
  name: 'search_docs',
  arguments: { query: '工单分流', topK: 3 },
  status: 'success',
  result: '命中 3 篇文档：工单分流规则、升级路径、回复模板',
  durationMs: 286,
};

const conversations: Conversation[] = [
  {
    id: 'conv_1',
    title: '工单分流工作流',
    createdAt: Date.now() - 120_000,
    updatedAt: Date.now() - 60_000,
    seed: 1,
    messages: [],
  },
  {
    id: 'conv_2',
    title: '总结流式协议',
    createdAt: Date.now() - 5_000,
    updatedAt: Date.now() - 2_000,
    seed: 2,
    messages: [],
  },
];

describe('accessibility (axe-core, serious/critical violations)', () => {
  it('ToolCallCard (expanded, with args and result)', async () => {
    const wrapper = track(
      mount(ToolCallCard, {
        attachTo: document.body,
        props: { call: doneToolCall, defaultOpen: true },
      }),
    );
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('ChatComposer', async () => {
    const wrapper = track(mount(ChatComposer, { attachTo: document.body }));
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('ChatComposer (streaming state with stop button)', async () => {
    const wrapper = track(mount(ChatComposer, { attachTo: document.body, props: { streaming: true } }));
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('ChatSidebar', async () => {
    const wrapper = track(
      mount(ChatSidebar, {
        attachTo: document.body,
        props: { conversations, activeId: 'conv_1' },
      }),
    );
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('RunTimeline', async () => {
    const wrapper = track(
      mount(RunTimeline, {
        attachTo: document.body,
        props: { toolCalls: [doneToolCall], status: 'done', contentLength: 120 },
      }),
    );
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('ChatMessage (user and assistant with tool call + markdown)', async () => {
    const userMessage: ChatMessageRecord = {
      id: 'msg_user',
      role: 'user',
      content: '帮我设计一个工单分流工作流',
      createdAt: Date.now(),
      status: 'done',
      toolCalls: [],
    };
    const assistantMessage: ChatMessageRecord = {
      id: 'msg_assistant',
      role: 'assistant',
      content: [
        '## 工单分流工作流',
        '',
        '建议拆成 **检索 → 草稿 → 校验 → 输出** 四段。',
        '',
        '- 检索知识库',
        '- 生成草稿并评估置信度',
        '',
        '| 节点 | 说明 |',
        '| --- | --- |',
        '| 检索 | 召回相似工单 |',
      ].join('\n'),
      createdAt: Date.now(),
      status: 'done',
      toolCalls: [doneToolCall],
      usage: { promptTokens: 42, completionTokens: 318 },
      durationMs: 1580,
      model: 'forge-mock-1',
      seed: 4821,
      attempt: 0,
    };

    const userWrapper = track(
      mount(ChatMessage, { attachTo: document.body, props: { message: userMessage } }),
    );
    const assistantWrapper = track(
      mount(ChatMessage, {
        attachTo: document.body,
        props: { message: assistantMessage, isLast: true },
      }),
    );
    await flushPromises();

    expect(assistantWrapper.find('h2').text()).toBe('工单分流工作流');
    expect(assistantWrapper.find('table').exists()).toBe(true);
    await expectNoSeriousA11yViolations(userWrapper.element);
    await expectNoSeriousA11yViolations(assistantWrapper.element);
  });

  it('WorkflowInspector (condition node, run trace and issues)', async () => {
    const graph = createDefaultGraph();
    const node = graph.nodes.find((item) => item.id === 'condition-1') as WorkflowNode;
    const plan = planWorkflowRun(graph.nodes, graph.edges);
    const steps: RunTraceStep[] = plan.ok
      ? plan.steps.map((step) => ({
          ...step,
          state: step.status === 'skipped' ? ('skipped' as const) : ('success' as const),
        }))
      : [];
    expect(steps.length).toBeGreaterThan(0);

    const issues = [
      ...getWorkflowIssues(graph.nodes, graph.edges),
      { code: 'no-output' as const, severity: 'warning' as const, message: '没有输出节点：运行结果不会被汇总展示。' },
    ];

    const wrapper = track(
      mount(WorkflowInspector, {
        attachTo: document.body,
        props: { node, steps, runState: 'done', runError: null, issues },
      }),
    );
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('WorkflowInspector (llm node with select + textarea)', async () => {
    const graph = createDefaultGraph();
    const node = graph.nodes.find((item) => item.id === 'llm-1') as WorkflowNode;
    const wrapper = track(
      mount(WorkflowInspector, { attachTo: document.body, props: { node } }),
    );
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('LandingPreview', async () => {
    const wrapper = track(mount(LandingPreview, { attachTo: document.body }));
    await expectNoSeriousA11yViolations(wrapper.element);
  });

  it('ThemeToggle updates aria state and toggles the theme', async () => {
    const wrapper = track(mount(ThemeToggle, { attachTo: document.body }));
    const button = wrapper.get('button');
    expect(button.attributes('aria-label')).toBe('切换到浅色主题');
    expect(button.attributes('aria-pressed')).toBe('false');
    await expectNoSeriousA11yViolations(wrapper.element);

    await button.trigger('click');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(button.attributes('aria-label')).toBe('切换到深色主题');
    expect(button.attributes('aria-pressed')).toBe('true');

    await button.trigger('click');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
