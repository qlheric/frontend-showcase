<script setup lang="ts">
import { computed, ref } from 'vue';
import AgentCore3D from './AgentCore3D.vue';
import AppIcon from './AppIcon.vue';

interface DemoScenario {
  id: string;
  label: string;
  stage: number;
  runId: string;
  prompt: string;
  tools: { name: string; args: string; duration: string }[];
  headline: string;
  summary: string;
  code: string;
}

const scenarios: DemoScenario[] = [
  {
    id: 'triage',
    label: '工单分流',
    stage: 1,
    runId: 'run_7k2',
    prompt: '帮我设计一个「工单分流」工作流：先检索知识库，再让模型给出置信度，低的转人工复核。',
    tools: [
      { name: 'search_docs', args: 'topK: 3 · hybrid', duration: '0.31s' },
      { name: 'inspect_schema', args: 'workflow_graph', duration: '0.28s' },
    ],
    headline: '置信度阈值分支已生成',
    summary: '拆分 检索 → 草稿 → 校验 → 输出 四段，低置信度自动路由至人工复核队列。',
    code: 'const route = confidence >= 0.80 ? "pass" : "review";',
  },
  {
    id: 'sse',
    label: 'SSE 排障',
    stage: 0,
    runId: 'run_9m4',
    prompt: '排查跨 chunk 的 SSE 帧截断与 CRLF 分隔兼容，确保流式工具卡片不丢事件。',
    tools: [
      { name: 'parse_stream_trace', args: 'chunkSize: 64B', duration: '0.19s' },
      { name: 'verify_delimiter', args: 'CRLF / LF', duration: '0.14s' },
    ],
    headline: '跨帧缓冲区状态机校验通过',
    summary: '保留未闭合残余字节至下个 chunk，按双换行切帧并严格校验 event/data 配对。',
    code: 'buffer = normalizeCRLF(chunk); emitCompleteFrames(buffer);',
  },
  {
    id: 'guard',
    label: '安全护栏',
    stage: 2,
    runId: 'run_4x8',
    prompt: '校验 Markdown 输出与 Shiki 代码块的双重 XSS 过滤链路，拦截任意脚本注入。',
    tools: [
      { name: 'dompurify_audit', args: 'strict_profile', duration: '0.12s' },
      { name: 'shiki_dual_theme', args: 'dark + light', duration: '0.22s' },
    ],
    headline: '双重消毒链路 0 违规',
    summary: 'markdown-it 禁用 raw HTML，高亮前后各经 DOMPurify 净化，script/事件属性全部剥离。',
    code: 'sanitize(highlight(sanitize(md.render(raw))));',
  },
];

const selectedId = ref<string>('triage');
const activeStage = ref<number>(1);
const pulseNonce = ref<number>(0);

const current = computed(() => scenarios.find((s) => s.id === selectedId.value) ?? scenarios[0]!);

function selectScenario(scenario: DemoScenario) {
  selectedId.value = scenario.id;
  activeStage.value = scenario.stage;
  pulseNonce.value += 1;
}

function handleStageSelect(index: number) {
  activeStage.value = index;
  pulseNonce.value += 1;
}
</script>

<template>
  <div class="preview">
    <div class="preview__glow" aria-hidden="true" />

    <div class="preview__stack">
      <ClientOnly>
        <AgentCore3D
          :active-stage="activeStage"
          :pulse-nonce="pulseNonce"
          @select-stage="handleStageSelect"
        />
        <template #fallback>
          <div class="preview__ssr-stage" aria-hidden="true">
            <span class="mono">Forge 3D Core · Ready</span>
          </div>
        </template>
      </ClientOnly>

      <figure class="preview__console">
        <figcaption class="preview__bar">
          <div class="preview__tabs" role="group" aria-label="实时切换演示场景">
            <button
              v-for="item in scenarios"
              :key="item.id"
              type="button"
              class="preview__tab"
              :class="{ 'is-active': item.id === current.id }"
              :aria-pressed="item.id === current.id"
              @click="selectScenario(item)"
            >
              {{ item.label }}
            </button>
          </div>
          <span class="preview__live">
            <span class="preview__live-dot" aria-hidden="true" />
            <span class="mono">{{ current.runId }}</span>
          </span>
        </figcaption>

        <div class="preview__body">
          <div class="preview__prompt">
            <span class="preview__prompt-icon" aria-hidden="true"><AppIcon name="chat" :size="13" /></span>
            <p>{{ current.prompt }}</p>
          </div>

          <div class="preview__tools" role="group" aria-label="工具调用">
            <div v-for="tool in current.tools" :key="tool.name" class="preview__tool">
              <span class="preview__tool-icon" aria-hidden="true"><AppIcon name="terminal" :size="12" /></span>
              <span class="preview__tool-name mono">{{ tool.name }}</span>
              <span class="preview__tool-args mono">{{ tool.args }}</span>
              <span class="preview__tool-ok"><AppIcon name="check" :size="12" /> {{ tool.duration }}</span>
            </div>
          </div>

          <div class="preview__answer">
            <p class="preview__answer-title">{{ current.headline }}</p>
            <p>{{ current.summary }}</p>
            <div class="preview__code mono" aria-hidden="true">
              <span>{{ current.code }}</span>
              <span class="preview__code-caret" />
            </div>
          </div>
        </div>
      </figure>
    </div>
  </div>
</template>

<style scoped>
.preview {
  position: relative;
  width: 100%;
  max-width: 580px;
  margin-inline: auto;
}

.preview__glow {
  position: absolute;
  inset: -10% -8%;
  z-index: 0;
  background:
    radial-gradient(46% 48% at 22% 18%, color-mix(in srgb, var(--color-action-primary-bg) 34%, transparent), transparent 72%),
    radial-gradient(42% 46% at 82% 76%, color-mix(in srgb, var(--forge-cyan, #22d3ee) 26%, transparent), transparent 72%);
  filter: blur(46px);
  opacity: 0.85;
  pointer-events: none;
}

.preview__stack {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.preview__ssr-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 256px;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-xl);
  background: var(--color-bg-raised);
  color: var(--color-text-brand);
  font-size: var(--font-size-xs);
}

.preview__console {
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-xl);
  background-color: color-mix(in srgb, var(--color-bg-surface) 92%, transparent);
  backdrop-filter: blur(16px);
  box-shadow: 0 22px 48px -22px rgba(0, 0, 0, 0.55);
}

.preview__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  padding: 9px 12px;
  border-bottom: 1px solid var(--color-border-subtle);
  background-color: color-mix(in srgb, var(--color-bg-raised) 76%, transparent);
}

.preview__tabs {
  display: inline-flex;
  gap: 5px;
}

.preview__tab {
  height: 26px;
  padding-inline: 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  background-color: transparent;
  color: var(--color-text-secondary);
  font-size: 11px;
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  transition: all 160ms ease;
}

.preview__tab:hover {
  border-color: var(--color-border-brand);
  color: var(--color-text-primary);
}

.preview__tab.is-active {
  border-color: var(--color-action-primary-bg);
  background-color: var(--color-action-primary-bg);
  color: var(--color-action-primary-text);
  font-weight: var(--font-weight-semibold);
}

.preview__live {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border: 1px solid var(--color-feedback-brand-border);
  border-radius: var(--radius-full);
  background-color: var(--color-feedback-brand-bg);
  color: var(--color-feedback-brand-text);
  font-size: 11px;
  font-weight: var(--font-weight-medium);
}

.preview__live-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: currentColor;
  animation: forge-pulse 1.4s ease-in-out infinite;
}

.preview__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
}

.preview__prompt {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 11px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background-color: color-mix(in srgb, var(--color-bg-raised) 82%, transparent);
  color: var(--color-text-primary);
  font-size: 12px;
  line-height: 1.5;
}

.preview__prompt-icon {
  display: inline-flex;
  margin-top: 2px;
  color: var(--color-text-brand);
}

.preview__tools {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.preview__tool {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-canvas);
  font-size: 11px;
  min-width: 0;
}

.preview__tool-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
  flex: 0 0 auto;
}

.preview__tool-name {
  color: var(--color-text-primary);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.preview__tool-args {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-tertiary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview__tool-ok {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--color-text-success);
  white-space: nowrap;
}

.preview__answer {
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 1.55;
}

.preview__answer-title {
  color: var(--color-text-primary);
  font-weight: var(--font-weight-semibold);
}

.preview__code {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--forge-cyan, #22d3ee) 26%, var(--color-border-subtle));
  border-radius: var(--radius-md);
  background-color: var(--color-bg-sunken);
  color: var(--forge-cyan, #22d3ee);
  font-size: 11px;
  overflow-x: auto;
  white-space: nowrap;
}

.preview__code-caret {
  display: inline-block;
  width: 6px;
  height: 12px;
  border-radius: 1px;
  background-color: var(--color-action-primary-bg);
  animation: forge-caret 0.9s steps(1) infinite;
  flex: 0 0 auto;
}

@media (max-width: 540px) {
  .preview__tools {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
