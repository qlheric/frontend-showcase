<script setup lang="ts">
import AppIcon from './AppIcon.vue';
</script>

<template>
  <div class="preview">
    <div class="preview__glow" aria-hidden="true" />

    <figure class="preview__window">
      <figcaption class="preview__chrome">
        <span class="preview__dots" aria-hidden="true"><i /><i /><i /></span>
        <span class="preview__window-title mono">forge · run_7k2</span>
        <span class="preview__live"><span class="preview__live-dot" aria-hidden="true" />SSE 流式</span>
      </figcaption>

      <div class="preview__body">
        <div class="preview__prompt">
          <span class="preview__prompt-icon" aria-hidden="true"><AppIcon name="chat" :size="13" /></span>
          <p>帮我设计一个「工单分流」工作流：先检索知识库，再让模型给出置信度，低的转人工复核。</p>
        </div>

        <div class="preview__tools" role="group" aria-label="工具调用">
          <div class="preview__tool">
            <span class="preview__tool-icon" aria-hidden="true"><AppIcon name="search" :size="13" /></span>
            <span class="preview__tool-name mono">search_docs</span>
            <span class="preview__tool-args mono">topK: 3</span>
            <span class="preview__tool-ok"><AppIcon name="check" :size="12" /> 0.31s</span>
          </div>
          <div class="preview__tool">
            <span class="preview__tool-icon" aria-hidden="true"><AppIcon name="terminal" :size="13" /></span>
            <span class="preview__tool-name mono">inspect_schema</span>
            <span class="preview__tool-args mono">workflow_graph</span>
            <span class="preview__tool-ok"><AppIcon name="check" :size="12" /> 0.28s</span>
          </div>
        </div>

        <div class="preview__answer">
          <p class="preview__answer-title">## 工单分流工作流</p>
          <p>
            建议拆成 <strong>检索 → 草稿 → 校验 → 输出</strong> 四段，并在校验节点设置条件分支：
          </p>
          <div class="preview__code mono" aria-hidden="true">
            <span><b class="tok-key">const</b> branch = confidence &gt;= <b class="tok-num">0.8</b></span>
            <span>&nbsp;&nbsp;? <b class="tok-str">"pass"</b> : <b class="tok-str">"review"</b>;</span>
            <span class="preview__code-caret" />
          </div>
        </div>
      </div>

      <div class="preview__foot" role="group" aria-label="事件流阶段">
        <span class="preview__pill">run_start</span>
        <span class="preview__pill">tool_start × 2</span>
        <span class="preview__pill preview__pill--active">token</span>
        <span class="preview__pill preview__pill--muted">done</span>
      </div>
    </figure>

    <div class="preview__float preview__float--top" aria-hidden="true">
      <span class="preview__float-dot" />
      <span class="mono">text/event-stream</span>
    </div>
    <div class="preview__float preview__float--bottom" aria-hidden="true">
      <AppIcon name="layers" :size="13" />
      <span>6 类节点 · 可运行画布</span>
    </div>
  </div>
</template>

<style scoped>
.preview {
  position: relative;
  width: 100%;
  max-width: 560px;
  margin-inline: auto;
  padding: 8px 0;
}

.preview__glow {
  position: absolute;
  inset: -12% -8%;
  z-index: 0;
  background:
    radial-gradient(42% 48% at 22% 18%, color-mix(in srgb, var(--color-action-primary-bg) 34%, transparent), transparent 70%),
    radial-gradient(38% 42% at 82% 82%, color-mix(in srgb, var(--color-info-500) 22%, transparent), transparent 72%);
  filter: blur(42px);
  opacity: 0.8;
  pointer-events: none;
}

.preview__window {
  position: relative;
  z-index: 1;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-xl);
  background-color: var(--color-bg-surface);
  box-shadow: var(--shadow-xl);
}

.preview__chrome {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 10px 14px;
  border-bottom: 1px solid var(--color-border-subtle);
  background-color: color-mix(in srgb, var(--color-bg-raised) 70%, transparent);
}

.preview__dots {
  display: inline-flex;
  gap: 5px;
}

.preview__dots i {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  background-color: var(--color-border-strong);
}

.preview__dots i:first-child {
  background-color: var(--color-action-primary-bg);
}

.preview__window-title {
  flex: 1 1 auto;
  color: var(--color-text-tertiary);
  font-size: 11px;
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
  gap: var(--space-3);
  padding: var(--space-4);
}

.preview__prompt {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  align-self: flex-end;
  max-width: 92%;
  padding: 9px 12px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg) var(--radius-lg) var(--radius-sm) var(--radius-lg);
  background-color: var(--color-bg-raised);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-normal);
}

.preview__prompt-icon {
  display: inline-flex;
  margin-top: 2px;
  color: var(--color-text-tertiary);
}

.preview__tools {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.preview__tool {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 7px 10px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-canvas);
  font-size: 11px;
}

.preview__tool-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.preview__tool-name {
  color: var(--color-text-primary);
  font-size: 11px;
  font-weight: var(--font-weight-semibold);
}

.preview__tool-args {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-tertiary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview__tool-ok {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--color-text-success);
  font-size: 11px;
  white-space: nowrap;
}

.preview__answer {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-relaxed);
}

.preview__answer strong {
  color: var(--color-text-primary);
  font-weight: var(--font-weight-semibold);
}

.preview__answer-title {
  color: var(--color-text-primary);
  font-family: var(--font-family-mono);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
}

.preview__code {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-secondary);
  font-size: 11px;
  line-height: 1.7;
  white-space: pre;
  overflow-x: auto;
}

.tok-key {
  color: var(--color-chart-6);
  font-weight: var(--font-weight-semibold);
}

.tok-num {
  color: var(--color-chart-4);
}

.tok-str {
  color: var(--color-chart-3);
}

.preview__code-caret {
  display: inline-block;
  width: 6px;
  height: 12px;
  margin-top: 1px;
  border-radius: 1px;
  background-color: var(--color-action-primary-bg);
  animation: forge-caret 0.9s steps(1) infinite;
}

.preview__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 10px 14px;
  border-top: 1px solid var(--color-border-subtle);
  background-color: color-mix(in srgb, var(--color-bg-canvas) 60%, transparent);
}

.preview__pill {
  padding: 2px 8px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  color: var(--color-text-tertiary);
  font-family: var(--font-family-mono);
  font-size: 10px;
}

.preview__pill--active {
  border-color: var(--color-border-brand);
  background-color: var(--color-bg-brand-subtle);
  color: var(--color-text-brand);
}

.preview__pill--muted {
  opacity: 0.6;
}

.preview__float {
  position: absolute;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 11px;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-full);
  background-color: var(--color-bg-raised);
  box-shadow: var(--shadow-lg);
  color: var(--color-text-secondary);
  font-size: 11px;
  white-space: nowrap;
}

.preview__float--top {
  top: 12%;
  right: -14px;
  animation: float-y 5s ease-in-out infinite;
}

.preview__float--bottom {
  bottom: 9%;
  left: -18px;
  animation: float-y 6s ease-in-out -2s infinite;
}

.preview__float-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-full);
  background-color: var(--color-solid-success-bg);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-solid-success-bg) 22%, transparent);
}

@keyframes float-y {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}

@media (max-width: 640px) {
  .preview__float--top {
    right: 4px;
    top: -14px;
  }

  .preview__float--bottom {
    left: 4px;
    bottom: -14px;
  }
}
</style>
