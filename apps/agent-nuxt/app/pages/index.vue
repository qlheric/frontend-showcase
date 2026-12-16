<script setup lang="ts">
import { UiCard } from '@showcase/ui-vue';
import AppIcon from '~/components/AppIcon.vue';
import LandingPreview from '~/components/LandingPreview.vue';
import type { IconName } from '~/lib/icons';

const SITE_URL = 'https://forge-agent.showcase.example';
const pageTitle = 'Forge · Agent 工作台 — 可观测的 AI Agent 对话与工作流画布';
const pageDescription =
  'Nuxt 4 SSR 打造的 AI Agent 工作台演示：Nitro BFF 流式对话、工具调用可视化、受控 Markdown 渲染与可运行的工作流画布。';

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
  ogType: 'website',
  ogUrl: `${SITE_URL}/`,
  ogSiteName: 'Forge · Agent 工作台',
  ogLocale: 'zh_CN',
  ogImage: `${SITE_URL}/og.svg`,
  ogImageAlt: 'Forge · Agent 工作台',
  twitterCard: 'summary_large_image',
  twitterTitle: pageTitle,
  twitterDescription: pageDescription,
  twitterImage: `${SITE_URL}/og.svg`,
  robots: 'index, follow',
});

useHead({
  link: [{ rel: 'canonical', href: `${SITE_URL}/` }],
});

const heroStats = [
  { value: 'SSE', label: 'text/event-stream 流式事件' },
  { value: '6', label: '类可编排画布节点' },
  { value: '0', label: '外部 API 密钥依赖' },
];

const features: { index: string; icon: IconName; title: string; text: string }[] = [
  {
    index: '01',
    icon: 'layers',
    title: '服务端渲染与 SEO',
    text: 'Nuxt 4 SSR 输出完整落地页内容；useSeoMeta 管理标题与 Open Graph，nuxt-schema-org 生成 FAQ 结构化数据，sitemap 与 robots 规则一并就绪。',
  },
  {
    index: '02',
    icon: 'chat',
    title: 'Nitro BFF 流式对话',
    text: 'server/api/chat/stream 以 text/event-stream 逐字推送；支持停止、重新生成与多会话列表，等待、流式与错误状态都有明确反馈。',
  },
  {
    index: '03',
    icon: 'terminal',
    title: '工具调用可视化',
    text: '每个助手回合都能展开工具的名称、参数、状态与结果，并附带一条按阶段排列的运行轨迹：调用了什么、花了多久、何时开始生成。',
  },
  {
    index: '04',
    icon: 'file',
    title: '受控 Markdown 渲染',
    text: 'markdown-it 关闭原始 HTML，输出先经 DOMPurify 消毒，再交给 Shiki 做双主题代码高亮，最终结果再次消毒后才通过 v-html 进入 DOM。',
  },
  {
    index: '05',
    icon: 'workflow',
    title: '可运行的工作流画布',
    text: '基于 @xyflow/vue：添加、连接、移动、删除节点，平移缩放与缩略图，节点检查器，以及按拓扑顺序执行、带条件分支的运行模拟。',
  },
  {
    index: '06',
    icon: 'spark',
    title: '设计令牌驱动',
    text: '所有颜色、间距、圆角与动效来自 @showcase/tokens 与 @showcase/ui-vue；暗色优先、单强调色，右上角一键切换亮色主题。',
  },
];

const steps = [
  {
    no: '01',
    title: '浏览器发起请求',
    text: '对话页向 BFF 提交会话 id、消息历史与 seed，请求头声明接受事件流。',
    code: 'POST /api/chat/stream',
  },
  {
    no: '02',
    title: 'Nitro BFF 生成事件计划',
    text: '默认 mock 提供商按 seed 生成确定性计划：思考、工具调用、回答分片，顺序与耗时每次都一致。',
    code: 'createMockPlan({ messages, seed })',
  },
  {
    no: '03',
    title: 'SSE 帧逐条推送',
    text: '每条事件写成 event: / data: 文本帧并立即写出，客户端逐块读取，不等待整个响应结束。',
    code: 'event: token\\ndata: {"delta":"## 推荐"}',
  },
  {
    no: '04',
    title: '客户端状态机驱动界面',
    text: 'SSE 解析器把事件交给 Pinia，工具卡片、Markdown 正文、运行轨迹与用量信息随之更新。',
    code: 'parseChatStreamEvent(frame)',
  },
];

const envRows = [
  { name: 'NUXT_LLM_PROVIDER', value: 'mock（默认）｜ openai-compatible', note: 'mock 不发起任何外部请求' },
  { name: 'NUXT_LLM_API_BASE', value: 'https://…/v1', note: 'OpenAI 兼容接口基址' },
  { name: 'NUXT_LLM_MODEL', value: '模型名称', note: '真实提供商模式下必填' },
  { name: 'NUXT_LLM_API_KEY', value: '由部署环境注入', note: '仓库不包含任何密钥' },
  { name: 'NUXT_MOCK_SPEED', value: '1（默认）· 0 为无延迟', note: '流式节奏倍率' },
];

const faqs = [
  {
    q: '这个演示会调用真实的大模型吗？',
    a: '默认不会。BFF 使用确定性的 Mock LLM，按 seed 生成固定的工具调用与回答，不访问任何外部网络，也不需要 API Key。只有显式设置 NUXT_LLM_PROVIDER=openai-compatible 并配置接口地址与模型后，才会转发到真实提供商。',
  },
  {
    q: '工作流画布会真正执行节点吗？',
    a: '画布运行的是确定性的模拟执行：按拓扑顺序推进，条件节点依据上游 LLM 的置信度与阈值选择分支，未命中的分支会被标记为已跳过，每个节点都会展示状态、耗时与输出摘要。',
  },
  {
    q: 'Markdown 渲染如何防御 XSS？',
    a: 'markdown-it 以 html: false 运行，原始 HTML 会被转义；DOMPurify 在渲染前后各消毒一次，Shiki 的高亮结果也会再次过滤，因此脚本标签、事件处理属性与 javascript: 链接都不会进入 DOM。',
  },
];

useSchemaOrg([
  defineWebPage({ '@type': 'FAQPage', name: pageTitle, description: pageDescription }),
  ...faqs.map((item) => defineQuestion({ name: item.q, acceptedAnswer: item.a })),
]);
</script>

<template>
  <div class="landing">
    <!-- Hero -->
    <section class="hero page" aria-labelledby="hero-title">
      <div class="hero__copy">
        <span class="eyebrow">
          <span class="eyebrow__dot" aria-hidden="true" />
          Nuxt 4 SSR · Nitro BFF · 可复现 Mock LLM
        </span>
        <h1 id="hero-title" class="hero__title">
          把 Agent 的每一步，<br />
          <span class="hero__accent">摊开在台面上。</span>
        </h1>
        <p class="hero__lede">
          Forge 是一个用于演示与交付的 AI Agent 工作台：对话经由 Nitro BFF 以 SSE 逐字流式返回，每次工具调用都可展开查看，
          Markdown 经过消毒与语法高亮，工作流画布可以增删连线并模拟运行。
        </p>
        <div class="hero__actions">
          <NuxtLink to="/chat" class="forge-btn forge-btn--primary forge-btn--lg">
            进入对话工作台
            <AppIcon name="arrow-right" :size="16" />
          </NuxtLink>
          <NuxtLink to="/workflows" class="forge-btn forge-btn--secondary forge-btn--lg">
            <AppIcon name="workflow" :size="16" />
            打开工作流画布
          </NuxtLink>
        </div>
        <dl class="hero__stats">
          <div v-for="stat in heroStats" :key="stat.label" class="hero__stat">
            <dt class="hero__stat-label">{{ stat.label }}</dt>
            <dd class="hero__stat-value mono">{{ stat.value }}</dd>
          </div>
        </dl>
      </div>

      <div class="hero__visual">
        <LandingPreview />
      </div>
    </section>

    <!-- Capabilities -->
    <section class="section page" aria-labelledby="features-title">
      <header class="section__head">
        <p class="section__eyebrow mono">01 — CAPABILITIES</p>
        <h2 id="features-title" class="section__title">六件事，一件不糊弄</h2>
        <p class="section__lede">
          从服务端渲染到画布节点，每一层都用真实实现说话：没有占位图，没有外部 CDN 字体，也没有写死的假数据接口。
        </p>
      </header>

      <div class="features">
        <UiCard v-for="feature in features" :key="feature.index" as="article" padding="lg" class="feature">
          <div class="feature__top">
            <span class="feature__icon" aria-hidden="true">
              <AppIcon :name="feature.icon" :size="18" />
            </span>
            <span class="feature__index mono" aria-hidden="true">{{ feature.index }}</span>
          </div>
          <h3 class="feature__title">{{ feature.title }}</h3>
          <p class="feature__text">{{ feature.text }}</p>
        </UiCard>
      </div>
    </section>

    <!-- How a run works -->
    <section class="section page" aria-labelledby="flow-title">
      <header class="section__head">
        <p class="section__eyebrow mono">02 — RUN LIFECYCLE</p>
        <h2 id="flow-title" class="section__title">一次流式运行的四个瞬间</h2>
        <p class="section__lede">
          对话接口只做一件事：把一次运行拆成有序事件，并立即写给客户端。协议简单，所以状态可预测、可测试、可替换。
        </p>
      </header>

      <div class="lifecycle">
        <ol class="lifecycle__steps">
          <li v-for="step in steps" :key="step.no" class="lifecycle__step">
            <span class="lifecycle__no mono">{{ step.no }}</span>
            <div class="lifecycle__body">
              <h3 class="lifecycle__title">{{ step.title }}</h3>
              <p class="lifecycle__text">{{ step.text }}</p>
              <code class="lifecycle__code mono">{{ step.code }}</code>
            </div>
          </li>
        </ol>

        <div class="sse-card" aria-label="SSE 事件示例">
          <div class="sse-card__head">
            <span class="sse-card__dots" aria-hidden="true"><i /><i /><i /></span>
            <span class="mono">/api/chat/stream</span>
            <span class="sse-card__type mono">text/event-stream</span>
          </div>
          <pre class="sse-card__pre mono"><code><span class="sse-ev">event:</span> run_start
<span class="sse-data">data:</span> {"runId":"run_7k2","provider":"mock","model":"forge-mock-1","seed":4821}

<span class="sse-ev">event:</span> tool_start
<span class="sse-data">data:</span> {"id":"call_1","name":"search_docs","arguments":{"query":"工单分流","topK":3}}

<span class="sse-ev">event:</span> tool_end
<span class="sse-data">data:</span> {"id":"call_1","status":"success","result":"命中 3 篇文档","durationMs":286}

<span class="sse-ev">event:</span> token
<span class="sse-data">data:</span> {"delta":"## 推荐结构"}

<span class="sse-ev">event:</span> done
<span class="sse-data">data:</span> {"finishReason":"stop","usage":{"promptTokens":42,"completionTokens":318}}</code></pre>
        </div>
      </div>
    </section>

    <!-- Mock switch -->
    <section class="section page" aria-labelledby="mock-title">
      <div class="mock">
        <div class="mock__copy">
          <p class="section__eyebrow mono">03 — PROVIDER SWITCH</p>
          <h2 id="mock-title" class="section__title">默认零密钥，也能换成真实模型</h2>
          <p class="mock__text">
            演示环境永远从 <code class="inline-code mono">mock</code> 起步：同一个问题、同一个 seed，得到完全相同的工具调用与回答，
            方便截图、录屏与自动化测试。需要接入真实模型时，只需在部署环境切换运行时环境变量——同一套 SSE 协议，前端无需改动。
          </p>
          <ul class="mock__points">
            <li>
              <AppIcon name="check" :size="15" />
              <span>Mock 模式不发起任何外部网络请求，也不需要任何 API Key。</span>
            </li>
            <li>
              <AppIcon name="check" :size="15" />
              <span>真实提供商模式走 OpenAI 兼容的 <code class="inline-code mono">/chat/completions</code> 流式接口。</span>
            </li>
            <li>
              <AppIcon name="check" :size="15" />
              <span>接口密钥只从部署环境读取，不会出现在客户端或仓库中。</span>
            </li>
          </ul>
        </div>

        <div class="env-table" role="table" aria-label="运行时环境变量">
          <div class="env-table__row env-table__row--head" role="row">
            <span role="columnheader">环境变量</span>
            <span role="columnheader">取值</span>
            <span role="columnheader">说明</span>
          </div>
          <div v-for="row in envRows" :key="row.name" class="env-table__row" role="row">
            <code class="env-table__name mono" role="cell">{{ row.name }}</code>
            <span class="env-table__value mono" role="cell">{{ row.value }}</span>
            <span class="env-table__note" role="cell">{{ row.note }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="section page" aria-labelledby="faq-title">
      <header class="section__head">
        <p class="section__eyebrow mono">04 — FAQ</p>
        <h2 id="faq-title" class="section__title">常见问题</h2>
      </header>
      <div class="faq-list">
        <details v-for="(faq, index) in faqs" :key="faq.q" class="faq" :open="index === 0">
          <summary class="faq__question">
            <span>{{ faq.q }}</span>
            <AppIcon name="chevron" :size="16" class="faq__chevron" />
          </summary>
          <p class="faq__answer">{{ faq.a }}</p>
        </details>
      </div>
    </section>

    <!-- CTA -->
    <section class="cta page" aria-labelledby="cta-title">
      <div class="cta__inner">
        <div class="cta__copy">
          <h2 id="cta-title" class="cta__title">现在就打开工作台，发一条消息试试。</h2>
          <p class="cta__text">不需要登录，不需要密钥。试着输入「设计一个工单分流工作流」，或直接去画布点击「运行模拟」。</p>
        </div>
        <div class="cta__actions">
          <NuxtLink to="/chat" class="forge-btn forge-btn--primary forge-btn--lg">
            <AppIcon name="chat" :size="16" />
            开始对话
          </NuxtLink>
          <NuxtLink to="/workflows" class="forge-btn forge-btn--secondary forge-btn--lg">
            运行工作流
            <AppIcon name="arrow-right" :size="16" />
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.landing {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  padding-bottom: var(--space-16);
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

.hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  align-items: center;
  gap: var(--space-10);
  padding-block: var(--space-16) var(--space-10);
}

.hero::before {
  content: '';
  position: absolute;
  inset: -40px 0 auto 0;
  height: 420px;
  z-index: -1;
  background:
    radial-gradient(46% 60% at 18% 10%, color-mix(in srgb, var(--color-action-primary-bg) 16%, transparent), transparent 70%),
    linear-gradient(to right, color-mix(in srgb, var(--color-border-subtle) 55%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in srgb, var(--color-border-subtle) 55%, transparent) 1px, transparent 1px);
  background-size:
    100% 100%,
    44px 44px,
    44px 44px;
  mask-image: radial-gradient(70% 80% at 30% 30%, #000 20%, transparent 100%);
  pointer-events: none;
}

.hero__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-5);
  min-width: 0;
}

.hero__title {
  color: var(--color-text-primary);
  font-size: clamp(2rem, 4.6vw, var(--font-size-5xl));
  font-weight: var(--font-weight-bold);
  line-height: 1.12;
  letter-spacing: -0.03em;
}

.hero__accent {
  background: linear-gradient(
    100deg,
    var(--color-text-brand) 0%,
    color-mix(in srgb, var(--color-text-brand) 60%, var(--color-chart-3)) 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.hero__lede {
  max-width: 56ch;
  color: var(--color-text-secondary);
  font-size: var(--font-size-lg);
  line-height: var(--font-line-height-relaxed);
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  margin-top: var(--space-1);
}

.hero__stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-6);
  margin: var(--space-2) 0 0;
  padding-top: var(--space-5);
  border-top: 1px solid var(--color-border-subtle);
  width: 100%;
}

.hero__stat {
  display: flex;
  flex-direction: column-reverse;
  gap: 2px;
}

.hero__stat-value {
  color: var(--color-text-primary);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  line-height: 1.1;
}

.hero__stat-label {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.hero__visual {
  min-width: 0;
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

.section {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.section__head {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: 680px;
}

.section__eyebrow {
  color: var(--color-text-brand);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: 0.1em;
}

.section__title {
  color: var(--color-text-primary);
  font-size: clamp(1.5rem, 2.6vw, var(--font-size-3xl));
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-tight, 1.2);
  letter-spacing: -0.02em;
}

.section__lede {
  color: var(--color-text-secondary);
  font-size: var(--font-size-md);
  line-height: var(--font-line-height-relaxed);
}

/* features --------------------------------------------------------- */
.features {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
}

.feature {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  transition:
    border-color var(--motion-duration-fast) var(--motion-easing-standard),
    transform var(--motion-duration-fast) var(--motion-easing-standard);
}

.feature:hover {
  border-color: var(--color-border-brand);
  transform: translateY(-2px);
}

.feature__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.feature__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border: 1px solid var(--color-border-brand);
  border-radius: var(--radius-md);
  background-color: color-mix(in srgb, var(--color-bg-brand-subtle) 60%, transparent);
  color: var(--color-text-brand);
}

.feature__index {
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.feature__title {
  color: var(--color-text-primary);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  letter-spacing: -0.01em;
}

.feature__text {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-relaxed);
}

/* lifecycle -------------------------------------------------------- */
.lifecycle {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--space-6);
  align-items: start;
}

.lifecycle__steps {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  list-style: none;
  margin: 0;
  padding: 0;
}

.lifecycle__step {
  position: relative;
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  gap: var(--space-3);
  padding: var(--space-3) 0;
}

.lifecycle__step + .lifecycle__step {
  border-top: 1px solid var(--color-border-subtle);
}

.lifecycle__no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: var(--color-bg-surface);
  color: var(--color-text-brand);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
}

.lifecycle__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.lifecycle__title {
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
}

.lifecycle__text {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-relaxed);
}

.lifecycle__code {
  align-self: flex-start;
  max-width: 100%;
  margin-top: 4px;
  padding: 3px 8px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-brand);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
}

.sse-card {
  overflow: hidden;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
  box-shadow: var(--shadow-lg);
}

.sse-card__head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: 10px 14px;
  border-bottom: 1px solid var(--color-border-subtle);
  background-color: color-mix(in srgb, var(--color-bg-raised) 72%, transparent);
  color: var(--color-text-tertiary);
  font-size: var(--font-size-xs);
}

.sse-card__dots {
  display: inline-flex;
  gap: 5px;
}

.sse-card__dots i {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  background-color: var(--color-border-strong);
}

.sse-card__dots i:first-child {
  background-color: var(--color-action-primary-bg);
}

.sse-card__type {
  margin-inline-start: auto;
  padding: 2px 8px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-full);
  color: var(--color-text-secondary);
  font-size: 10px;
}

.sse-card__pre {
  margin: 0;
  padding: var(--space-4);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-secondary);
  font-size: var(--font-size-xs);
  line-height: 1.8;
  overflow-x: auto;
}

.sse-ev {
  color: var(--color-text-brand);
  font-weight: var(--font-weight-semibold);
}

.sse-data {
  color: var(--color-text-success);
}

/* mock ------------------------------------------------------------- */
.mock {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: var(--space-8);
  align-items: center;
  padding: var(--space-8);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-xl);
  background:
    radial-gradient(60% 90% at 100% 0%, color-mix(in srgb, var(--color-action-primary-bg) 12%, transparent), transparent 70%),
    var(--color-bg-surface);
}

.mock__copy {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.mock__text {
  color: var(--color-text-secondary);
  font-size: var(--font-size-md);
  line-height: var(--font-line-height-relaxed);
}

.mock__points {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  list-style: none;
  padding: 0;
  margin: 0;
}

.mock__points li {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-normal);
}

.mock__points svg {
  margin-top: 3px;
  color: var(--color-text-success);
}

.inline-code {
  padding: 1px 5px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-sm);
  background-color: var(--color-bg-sunken);
  color: var(--color-text-brand);
  font-size: 0.9em;
}

.env-table {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-canvas);
  overflow: hidden;
}

.env-table__row {
  display: grid;
  grid-template-columns: minmax(150px, 1.1fr) minmax(120px, 1fr) minmax(120px, 1fr);
  gap: var(--space-3);
  padding: 10px 14px;
  border-top: 1px solid var(--color-border-subtle);
  font-size: var(--font-size-xs);
  align-items: center;
}

.env-table__row--head {
  border-top: 0;
  background-color: color-mix(in srgb, var(--color-bg-raised) 60%, transparent);
  color: var(--color-text-tertiary);
  font-weight: var(--font-weight-medium);
  letter-spacing: 0.04em;
}

.env-table__name {
  color: var(--color-text-brand);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;
}

.env-table__value {
  color: var(--color-text-primary);
  overflow-wrap: anywhere;
}

.env-table__note {
  color: var(--color-text-tertiary);
  line-height: var(--font-line-height-normal);
}

/* faq -------------------------------------------------------------- */
.faq-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: 860px;
}

.faq {
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background-color: var(--color-bg-surface);
  transition: border-color var(--motion-duration-fast) var(--motion-easing-standard);
}

.faq[open] {
  border-color: var(--color-border-default);
}

.faq__question {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-4);
  color: var(--color-text-primary);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  list-style: none;
}

.faq__question::-webkit-details-marker {
  display: none;
}

.faq__question:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: 2px;
  border-radius: var(--radius-lg);
}

.faq__chevron {
  color: var(--color-text-tertiary);
  transition: transform var(--motion-duration-fast) var(--motion-easing-standard);
}

.faq[open] .faq__chevron {
  transform: rotate(90deg);
  color: var(--color-text-brand);
}

.faq__answer {
  padding: 0 var(--space-4) var(--space-4);
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-relaxed);
}

/* cta -------------------------------------------------------------- */
.cta {
  padding-top: var(--space-4);
}

.cta__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-6);
  padding: var(--space-8);
  border: 1px solid var(--color-border-brand);
  border-radius: var(--radius-xl);
  background:
    radial-gradient(60% 120% at 0% 0%, color-mix(in srgb, var(--color-action-primary-bg) 22%, transparent), transparent 70%),
    var(--color-bg-surface);
  box-shadow: var(--shadow-lg);
}

.cta__copy {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: 560px;
}

.cta__title {
  color: var(--color-text-primary);
  font-size: clamp(1.375rem, 2.2vw, var(--font-size-2xl));
  font-weight: var(--font-weight-bold);
  letter-spacing: -0.02em;
}

.cta__text {
  color: var(--color-text-secondary);
  font-size: var(--font-size-sm);
  line-height: var(--font-line-height-relaxed);
}

.cta__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

/* responsive ------------------------------------------------------- */
@media (max-width: 1024px) {
  .hero {
    grid-template-columns: minmax(0, 1fr);
    padding-block: var(--space-10) var(--space-6);
    gap: var(--space-8);
  }

  .hero__visual {
    max-width: 620px;
    margin-inline: auto;
    width: 100%;
  }

  .features {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .lifecycle,
  .mock {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 680px) {
  .landing {
    gap: var(--space-12);
  }

  .features {
    grid-template-columns: minmax(0, 1fr);
  }

  .mock,
  .cta__inner {
    padding: var(--space-5);
  }

  .env-table__row {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }

  .env-table__row--head {
    display: none;
  }
}
</style>
