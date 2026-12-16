<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  Background,
  Controls,
  MiniMap,
  Panel,
  VueFlow,
  setupVueFlow,
  type Connection,
  type XYPosition,
} from '@xyflow/vue';
import '@xyflow/vue/dist/style.css';
import type { WorkflowEdge, WorkflowNode } from '~/lib/workflow';
import WorkflowNodeCard from './WorkflowNode.vue';

const nodes = defineModel<WorkflowNode[]>('nodes', { required: true });
const edges = defineModel<WorkflowEdge[]>('edges', { required: true });
const selectedId = defineModel<string | null>('selectedId', { default: null });

const emit = defineEmits<{ connect: [connection: Connection] }>();

const wrapperRef = ref<HTMLDivElement | null>(null);

const { onConnect, onNodeClick, onPaneClick, screenToFlowPosition, fitView } = setupVueFlow();

onConnect((connection) => {
  emit('connect', connection);
});

onNodeClick(({ node }) => {
  selectedId.value = node.id;
});

onPaneClick(() => {
  selectedId.value = null;
});

let fitTimer: ReturnType<typeof setTimeout> | null = null;
let resizeObserver: ResizeObserver | null = null;

function scheduleFit() {
  if (fitTimer) clearTimeout(fitTimer);
  fitTimer = setTimeout(() => {
    void fitView({ padding: 0.14, maxZoom: 1.05, duration: 280 });
  }, 140);
}

onMounted(() => {
  void nextTick(() => scheduleFit());
  if (wrapperRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => scheduleFit());
    resizeObserver.observe(wrapperRef.value);
  }
});

onBeforeUnmount(() => {
  if (fitTimer) clearTimeout(fitTimer);
  resizeObserver?.disconnect();
});

/** Flow coordinates at the centre of the visible canvas (used when adding nodes). */
function getCenterPosition(): XYPosition {
  const element = wrapperRef.value;
  if (!element) return { x: 260, y: 240 };
  const rect = element.getBoundingClientRect();
  try {
    return screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  } catch (error) {
    console.debug('[WorkflowCanvas] screenToFlowPosition fallback', error);
    return { x: rect.width / 2, y: rect.height / 2 };
  }
}

defineExpose({ getCenterPosition, fitView });
</script>

<template>
  <div ref="wrapperRef" class="flow-canvas">
    <VueFlow
      v-model:nodes="nodes"
      v-model:edges="edges"
      :delete-key-code="null"
      :min-zoom="0.35"
      :max-zoom="1.8"
      :fit-view-on-init="true"
      :fit-view-options="{ padding: 0.16 }"
      :default-edge-options="{ type: 'smoothstep' }"
      :connection-radius="26"
    >
      <template #node-agent="nodeProps">
        <WorkflowNodeCard v-bind="nodeProps" />
      </template>

      <Background variant="dots" :gap="22" :size="1.4" />
      <Controls position="bottom-left" :show-interactive="false" />
      <MiniMap position="bottom-right" pannable zoomable />
      <Panel position="top-right" class="flow-hint">
        拖拽节点右侧圆点连线 · 滚轮缩放 · 拖拽空白平移
      </Panel>
    </VueFlow>
  </div>
</template>

<style scoped>
.flow-canvas {
  width: 100%;
  height: 100%;
  min-height: 0;
}
</style>
