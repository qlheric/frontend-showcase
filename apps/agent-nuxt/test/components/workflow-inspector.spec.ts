import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { describe, expect, it } from 'vitest';
import { UiSelect } from '@showcase/ui-vue';
import WorkflowInspector from '~/components/WorkflowInspector.vue';
import {
  createDefaultGraph,
  type RunTraceStep,
  type WorkflowIssue,
  type WorkflowNode,
} from '~/lib/workflow';

const graph = createDefaultGraph();

function getNode(id: string): WorkflowNode {
  const node = graph.nodes.find((item) => item.id === id);
  if (!node) throw new Error(`missing fixture node: ${id}`);
  return node;
}

function inputValue(wrapper: ReturnType<typeof mount>, index: number): string {
  const input = wrapper.findAll('input')[index];
  return (input?.element as HTMLInputElement | undefined)?.value ?? '';
}

describe('WorkflowInspector', () => {
  it('shows onboarding hints and the idle run state when nothing is selected', () => {
    const wrapper = mount(WorkflowInspector, { props: { node: null } });

    expect(wrapper.get('aside').attributes('aria-label')).toBe('节点检查器与运行轨迹');
    expect(wrapper.text()).toContain('节点检查器');
    expect(wrapper.text()).toContain('点击画布中的节点查看与编辑属性');
    expect(wrapper.text()).toContain('运行轨迹');
    expect(wrapper.text()).toContain('待运行');
    expect(wrapper.text()).toContain('点击「运行模拟」');
    expect(wrapper.find('.inspector__form').exists()).toBe(false);
    expect(wrapper.find('.issues').exists()).toBe(false);
  });

  it('renders trigger fields and emits label, description and config updates', async () => {
    const wrapper = mount(WorkflowInspector, { props: { node: getNode('trigger-1') } });
    const inputs = wrapper.findAll('input');

    expect(inputs).toHaveLength(3);
    expect(inputValue(wrapper, 0)).toBe('接收工单');
    expect(inputValue(wrapper, 1)).toBe('接收工单原文与渠道标识');
    expect(inputValue(wrapper, 2)).toBe('工单原文');
    expect(wrapper.text()).toContain('触发器');

    await inputs[0]!.setValue('新的入口名');
    expect(wrapper.emitted('update:label')).toEqual([['新的入口名']]);

    await inputs[1]!.setValue('新备注');
    expect(wrapper.emitted('update:description')).toEqual([['新备注']]);

    await inputs[2]!.setValue('客户消息');
    expect(wrapper.emitted('update:config')).toEqual([[{ inputLabel: '客户消息' }]]);
  });

  it('renders llm fields and emits prompt and model patches', async () => {
    const wrapper = mount(WorkflowInspector, { props: { node: getNode('llm-1') } });
    const textarea = wrapper.get('textarea');
    expect((textarea.element as HTMLTextAreaElement).value).toContain('基于检索片段');

    await textarea.setValue('新的提示词');
    expect(wrapper.emitted('update:config')?.at(-1)).toEqual([{ prompt: '新的提示词' }]);

    wrapper.getComponent(UiSelect).vm.$emit('update:modelValue', 'forge-mock-reasoner');
    await nextTick();
    expect(wrapper.emitted('update:config')?.at(-1)).toEqual([{ model: 'forge-mock-reasoner' }]);
  });

  it('renders a numeric threshold select for condition nodes', async () => {
    const wrapper = mount(WorkflowInspector, { props: { node: getNode('condition-1') } });
    const select = wrapper.getComponent(UiSelect);
    expect(select.text()).toContain('0.80');

    select.vm.$emit('update:modelValue', '0.95');
    await nextTick();
    expect(wrapper.emitted('update:config')?.at(-1)).toEqual([{ threshold: 0.95 }]);

    // Non-numeric values from the select are ignored.
    select.vm.$emit('update:modelValue', 'not-a-number');
    await nextTick();
    expect(wrapper.emitted('update:config')).toHaveLength(1);
  });

  it('renders tool and output specifics and emits config patches', async () => {
    const toolWrapper = mount(WorkflowInspector, { props: { node: getNode('tool-1') } });
    const args = toolWrapper.get('textarea');
    expect((args.element as HTMLTextAreaElement).value).toBe('{"queue": "review"}');
    expect(toolWrapper.text()).toContain('工具调用');

    await args.setValue('{"queue":"manual"}');
    expect(toolWrapper.emitted('update:config')?.at(-1)).toEqual([{ args: '{"queue":"manual"}' }]);

    toolWrapper.getComponent(UiSelect).vm.$emit('update:modelValue', 'run_sql');
    await nextTick();
    expect(toolWrapper.emitted('update:config')?.at(-1)).toEqual([{ tool: 'run_sql' }]);

    const outputWrapper = mount(WorkflowInspector, { props: { node: getNode('output-1') } });
    expect(outputWrapper.getComponent(UiSelect).text()).toContain('markdown');
    outputWrapper.getComponent(UiSelect).vm.$emit('update:modelValue', 'json');
    await nextTick();
    expect(outputWrapper.emitted('update:config')?.at(-1)).toEqual([{ format: 'json' }]);
  });

  it('clamps retrieve Top-K input into the 1–10 range', async () => {
    const wrapper = mount(WorkflowInspector, { props: { node: getNode('retrieve-1') } });
    const inputs = wrapper.findAll('input');
    // inputs[0] = label, inputs[1] = description, inputs[2] = Top-K
    await inputs[2]!.setValue('50');
    expect(wrapper.emitted('update:config')?.at(-1)).toEqual([{ topK: 10 }]);
    await inputs[2]!.setValue('0');
    expect(wrapper.emitted('update:config')?.at(-1)).toEqual([{ topK: 1 }]);
    await inputs[2]!.setValue('abc');
    expect(wrapper.emitted('update:config')).toHaveLength(2);
  });

  it('emits delete with the selected node id', async () => {
    const wrapper = mount(WorkflowInspector, { props: { node: getNode('trigger-1') } });
    const deleteButton = wrapper.findAll('button').find((button) => button.text().includes('删除节点'));
    expect(deleteButton).toBeDefined();

    await deleteButton!.trigger('click');
    expect(wrapper.emitted('delete')).toEqual([['trigger-1']]);
  });

  it('renders run trace steps with duration, status labels and outputs', () => {
    const steps: RunTraceStep[] = [
      {
        nodeId: 'trigger-1',
        label: '接收工单',
        kind: 'trigger',
        status: 'success',
        output: '已接收输入：工单原文',
        durationMs: 220,
        state: 'success',
      },
      {
        nodeId: 'tool-1',
        label: '记录复核工单',
        kind: 'tool',
        status: 'skipped',
        output: '未满足上游分支条件，已跳过。',
        durationMs: 0,
        state: 'skipped',
      },
      {
        nodeId: 'llm-1',
        label: '生成回复',
        kind: 'llm',
        status: 'success',
        output: '生成草稿 200 字 · 置信度 0.88',
        durationMs: 1260,
        state: 'running',
      },
      {
        nodeId: 'output-1',
        label: '发送回复',
        kind: 'output',
        status: 'success',
        output: '已输出结果（markdown）',
        durationMs: 1260,
        state: 'success',
      },
    ];
    const wrapper = mount(WorkflowInspector, {
      props: { node: null, steps, runState: 'running', runError: null },
    });

    const items = wrapper.findAll('.trace__item');
    expect(items).toHaveLength(4);
    expect(items[0]!.text()).toContain('01');
    expect(items[0]!.text()).toContain('接收工单');
    expect(items[0]!.text()).toContain('220ms');
    expect(items[0]!.text()).toContain('完成');
    expect(items[0]!.text()).toContain('已接收输入：工单原文');

    expect(items[1]!.text()).toContain('已跳过');
    expect(items[1]!.text()).toContain('未满足上游分支条件');
    expect(items[1]!.classes()).toContain('trace__item--skipped');
    expect(items[1]!.find('.trace__duration').exists()).toBe(false);

    // Running steps show their output but no duration yet.
    expect(items[2]!.text()).toContain('生成草稿 200 字 · 置信度 0.88');
    expect(items[2]!.classes()).toContain('trace__item--running');
    expect(items[2]!.find('.trace__duration').exists()).toBe(false);
    expect(wrapper.text()).toContain('运行中');

    // Durations over one second are formatted in seconds once the step settles.
    expect(items[3]!.text()).toContain('1.26s');
    expect(items[3]!.text()).toContain('已输出结果（markdown）');
  });

  it('shows the run error alert and canvas issues', () => {
    const issues: WorkflowIssue[] = [
      { code: 'no-output', severity: 'warning', message: '没有输出节点：运行结果不会被汇总展示。' },
      { code: 'cycle', severity: 'error', message: '存在环路：连线必须构成有向无环图。' },
    ];
    const wrapper = mount(WorkflowInspector, {
      props: { node: null, issues, runState: 'error', runError: '画布中存在环路，无法执行。' },
    });

    expect(wrapper.get('[role="alert"]').text()).toContain('画布中存在环路，无法执行。');
    expect(wrapper.text()).toContain('画布检查');
    expect(wrapper.text()).toContain('没有输出节点');
    expect(wrapper.text()).toContain('存在环路');

    const items = wrapper.findAll('.issues__item');
    expect(items).toHaveLength(2);
    expect(items[0]!.text()).toContain('提醒');
    expect(items[1]!.text()).toContain('错误');
  });
});
