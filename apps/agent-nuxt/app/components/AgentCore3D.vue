<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';

const props = withDefaults(
  defineProps<{
    /** Highlighted pipeline stage (0: SSE, 1: Tool, 2: Sandbox, 3: Output) */
    activeStage?: number;
    /** Increment to trigger an orbital energy burst */
    pulseNonce?: number;
  }>(),
  {
    activeStage: 0,
    pulseNonce: 0,
  },
);

const emit = defineEmits<{
  'select-stage': [index: number];
}>();

const hostRef = ref<HTMLDivElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const rendererMode = ref<'webgl' | 'canvas2d'>('webgl');
const isDragging = ref(false);

const stageMeta = [
  { key: 'SSE', label: '01 SSE 流式', color: '#ff6b2c', hex: 0xff6b2c },
  { key: 'TOOL', label: '02 工具调用', color: '#22d3ee', hex: 0x22d3ee },
  { key: 'GUARD', label: '03 沙箱消毒', color: '#a855f7', hex: 0xa855f7 },
  { key: 'OUT', label: '04 结构输出', color: '#34d399', hex: 0x34d399 },
];

let cleanupFn: (() => void) | null = null;
let boostEnergy = 0;

watch(
  () => props.pulseNonce,
  () => {
    boostEnergy = 1;
  },
);

onMounted(() => {
  const host = hostRef.value;
  const canvas = canvasRef.value;
  if (!host || !canvas) return;

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let pointerX = 0;
  let pointerY = 0;
  let dragRotY = 0;
  let dragRotX = 0;
  let lastX = 0;
  let lastY = 0;
  let rafId = 0;

  const onPointerDown = (e: PointerEvent) => {
    isDragging.value = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    if (isDragging.value) {
      dragRotY += (e.clientX - lastX) * 0.008;
      dragRotX = Math.max(-0.65, Math.min(0.65, dragRotX + (e.clientY - lastY) * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    isDragging.value = false;
    canvas.releasePointerCapture?.(e.pointerId);
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);

  // Try Three.js WebGL first; gracefully fall back to high-DPI 3D projection Canvas2D
  // so software-only or restricted headless browsers still render a vivid 3D scene.
  let renderer: THREE.WebGLRenderer | null = null;
  const probe = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const canTryWebGL =
    typeof WebGLRenderingContext !== 'undefined' &&
    Boolean(probe && (probe.getContext('webgl2') || probe.getContext('webgl')));
  if (canTryWebGL) {
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch (error) {
      console.debug('[AgentCore3D] WebGL unavailable, switching to 3D Canvas2D fallback', error);
      renderer = null;
    }
  }

  if (renderer) {
    rendererMode.value = 'webgl';
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.35, 6.2);

    const root = new THREE.Group();
    scene.add(root);

    // Lighting
    const ambient = new THREE.AmbientLight(0xdbeafe, 1.35);
    const keyLight = new THREE.PointLight(0xff7a3d, 26, 20);
    keyLight.position.set(3.2, 2.6, 3.8);
    const rimLight = new THREE.PointLight(0x22d3ee, 22, 20);
    rimLight.position.set(-3.4, -2.0, 2.8);
    scene.add(ambient, keyLight, rimLight);

    // Central faceted core + outer wireframe prism
    const coreGeo = new THREE.IcosahedronGeometry(0.92, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xff6b2c,
      emissive: 0xff4d12,
      emissiveIntensity: 0.42,
      metalness: 0.55,
      roughness: 0.22,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    const cageGeo = new THREE.IcosahedronGeometry(1.26, 1);
    const cageMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    root.add(cageMesh);

    // 4 stage orbital rings + satellite nodes
    const ringConfigs = [
      { radius: 1.78, tiltX: 1.12, tiltZ: 0.25, speed: 0.55 },
      { radius: 2.08, tiltX: -0.92, tiltZ: 0.58, speed: -0.44 },
      { radius: 2.38, tiltX: 0.48, tiltZ: -0.95, speed: 0.36 },
      { radius: 2.65, tiltX: -0.32, tiltZ: -0.45, speed: -0.28 },
    ];

    const ringGroups: THREE.Group[] = [];
    const ringMats: THREE.MeshBasicMaterial[] = [];
    const satellites: { mesh: THREE.Mesh; radius: number; speed: number; phase: number }[] = [];

    ringConfigs.forEach((cfg, idx) => {
      const group = new THREE.Group();
      group.rotation.set(cfg.tiltX, 0, cfg.tiltZ);
      const stage = stageMeta[idx] ?? stageMeta[0]!;

      const torusGeo = new THREE.TorusGeometry(cfg.radius, 0.018, 12, 96);
      const torusMat = new THREE.MeshBasicMaterial({
        color: stage.hex,
        transparent: true,
        opacity: 0.52,
      });
      const torus = new THREE.Mesh(torusGeo, torusMat);
      group.add(torus);

      const satGeo = new THREE.SphereGeometry(0.11, 16, 16);
      const satMat = new THREE.MeshStandardMaterial({
        color: stage.hex,
        emissive: stage.hex,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      const sat = new THREE.Mesh(satGeo, satMat);
      group.add(sat);

      root.add(group);
      ringGroups.push(group);
      ringMats.push(torusMat);
      satellites.push({ mesh: sat, radius: cfg.radius, speed: cfg.speed, phase: idx * 1.55 });
    });

    // Particle field around the core
    const particleCount = 150;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const cOrange = new THREE.Color(0xff7a3d);
    const cCyan = new THREE.Color(0x22d3ee);
    const cWhite = new THREE.Color(0xe2e8f0);

    for (let i = 0; i < particleCount; i += 1) {
      const r = 1.65 + (i % 19) * 0.13;
      const theta = i * 2.39996;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / particleCount);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.85;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const pick = i % 3 === 0 ? cOrange : i % 3 === 1 ? cCyan : cWhite;
      colors[i * 3] = pick.r;
      colors[i * 3 + 1] = pick.g;
      colors[i * 3 + 2] = pick.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
    });
    const stars = new THREE.Points(starGeo, starMat);
    root.add(stars);

    const resize = () => {
      const w = Math.max(host.clientWidth, 260);
      const h = Math.max(host.clientHeight, 220);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer?.setSize(w, h, false);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) * 0.001;
      boostEnergy = Math.max(0, boostEnergy * 0.94);

      const active = props.activeStage ?? 0;
      const activeColor = (stageMeta[active] ?? stageMeta[0]!).hex;
      coreMat.color.lerp(new THREE.Color(activeColor), 0.08);
      coreMat.emissive.lerp(new THREE.Color(activeColor), 0.08);
      coreMat.emissiveIntensity = 0.4 + boostEnergy * 0.85;

      const scalePulse = 1 + Math.sin(t * 2.4) * 0.04 + boostEnergy * 0.14;
      coreMesh.scale.setScalar(scalePulse);
      coreMesh.rotation.y = t * 0.48;
      coreMesh.rotation.x = t * 0.24;
      cageMesh.rotation.y = -t * 0.28;
      cageMesh.rotation.z = t * 0.18;
      stars.rotation.y = t * 0.08;

      ringMats.forEach((mat, idx) => {
        const isCurrent = idx === active;
        mat.opacity = isCurrent ? 0.95 : 0.28;
      });

      satellites.forEach((sat, idx) => {
        const angle = sat.phase + t * (sat.speed * (1.1 + boostEnergy * 1.6));
        sat.mesh.position.set(Math.cos(angle) * sat.radius, Math.sin(angle) * sat.radius, 0);
        const s = idx === active ? 1.45 + boostEnergy * 0.45 : 0.9;
        sat.mesh.scale.setScalar(s);
      });

      const targetY = dragRotY + pointerX * 0.34;
      const targetX = dragRotX + pointerY * 0.24;
      root.rotation.y += (targetY - root.rotation.y) * 0.07;
      root.rotation.x += (targetX - root.rotation.x) * 0.07;

      renderer?.render(scene, camera);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    render(performance.now());

    cleanupFn = () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      coreGeo.dispose();
      coreMat.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      ringGroups.forEach((group) => {
        group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material.dispose();
            }
          }
        });
      });
      renderer?.dispose();
    };
  } else {
    // High-DPI Canvas2D 3D perspective fallback
    rendererMode.value = 'canvas2d';
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const resize2d = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(host.clientWidth, 260);
        const h = Math.max(host.clientHeight, 220);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize2d();
      const observer = new ResizeObserver(resize2d);
      observer.observe(host);

      const start = performance.now();
      const draw2d = (now: number) => {
        const t = (now - start) * 0.001;
        const w = host.clientWidth || 360;
        const h = host.clientHeight || 240;
        const cx = w / 2;
        const cy = h / 2;
        ctx.clearRect(0, 0, w, h);

        const active = props.activeStage ?? 0;
        const activeHex = (stageMeta[active] ?? stageMeta[0]!).color;

        const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.min(w, h) * 0.48);
        glow.addColorStop(0, `${activeHex}66`);
        glow.addColorStop(0.5, '#22d3ee22');
        glow.addColorStop(1, 'transparent');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);

        stageMeta.forEach((stage, idx) => {
          const rx = (56 + idx * 24) * (Math.min(w, h) / 260);
          const ry = rx * (0.42 + idx * 0.06);
          const rot = (idx - 1.5) * 0.42 + dragRotY * 0.5 + pointerX * 0.12;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.strokeStyle = idx === active ? stage.color : `${stage.color}55`;
          ctx.lineWidth = idx === active ? 2.2 : 1.1;
          ctx.stroke();

          const angle = t * (0.9 - idx * 0.14) + idx * 1.4;
          const sx = Math.cos(angle) * rx;
          const sy = Math.sin(angle) * ry;
          ctx.beginPath();
          ctx.arc(sx, sy, idx === active ? 5.5 : 3.8, 0, Math.PI * 2);
          ctx.fillStyle = stage.color;
          ctx.fill();
          ctx.restore();
        });

        ctx.beginPath();
        ctx.arc(cx, cy, 22 + Math.sin(t * 2.4) * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = activeHex;
        ctx.fill();

        if (!reducedMotion) {
          rafId = requestAnimationFrame(draw2d);
        }
      };

      draw2d(performance.now());
      cleanupFn = () => {
        cancelAnimationFrame(rafId);
        observer.disconnect();
      };
    }
  }

  const prevCleanup = cleanupFn;
  cleanupFn = () => {
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    prevCleanup?.();
  };
});

onBeforeUnmount(() => {
  cleanupFn?.();
});
</script>

<template>
  <div class="core3d" :class="{ 'is-dragging': isDragging }">
    <div ref="hostRef" class="core3d__stage">
      <canvas
        ref="canvasRef"
        class="core3d__canvas"
        aria-label="可拖拽旋转的 3D Agent 执行管线星核"
      />
      <div class="core3d__hud-top">
        <span class="core3d__chip mono">
          <span class="core3d__pulse-dot" aria-hidden="true" />
          {{ rendererMode === 'webgl' ? 'WebGL 3D · 60fps' : '3D Projection' }}
        </span>
        <span class="core3d__hint">拖拽旋转 · 悬停追踪</span>
      </div>
    </div>

    <div class="core3d__stages" role="group" aria-label="切换 3D 管线层级">
      <button
        v-for="(stage, idx) in stageMeta"
        :key="stage.key"
        type="button"
        class="core3d__stage-btn"
        :class="{ 'is-active': idx === activeStage }"
        :style="{ '--stage-color': stage.color }"
        :aria-pressed="idx === activeStage"
        @click="emit('select-stage', idx)"
      >
        <span class="core3d__stage-dot" aria-hidden="true" />
        <span>{{ stage.label }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.core3d {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.core3d__stage {
  position: relative;
  height: 256px;
  overflow: hidden;
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-xl);
  background:
    radial-gradient(62% 72% at 50% 45%, color-mix(in srgb, var(--color-action-primary-bg) 16%, transparent), transparent 72%),
    radial-gradient(50% 60% at 80% 20%, color-mix(in srgb, var(--forge-cyan, #22d3ee) 16%, transparent), transparent 70%),
    linear-gradient(160deg, color-mix(in srgb, var(--color-bg-raised) 88%, transparent), var(--color-bg-sunken));
  cursor: grab;
  box-shadow:
    inset 0 1px 0 color-mix(in srgb, #ffffff 12%, transparent),
    0 20px 44px -18px color-mix(in srgb, var(--color-action-primary-bg) 32%, transparent);
}

.core3d.is-dragging .core3d__stage {
  cursor: grabbing;
}

.core3d__canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}

.core3d__hud-top {
  position: absolute;
  inset: 12px 14px auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
}

.core3d__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid color-mix(in srgb, var(--color-border-brand) 65%, transparent);
  border-radius: var(--radius-full);
  background-color: color-mix(in srgb, var(--color-bg-canvas) 78%, transparent);
  color: var(--color-text-primary);
  font-size: 11px;
  backdrop-filter: blur(8px);
}

.core3d__pulse-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background-color: var(--forge-cyan, #22d3ee);
  box-shadow: 0 0 10px var(--forge-cyan, #22d3ee);
  animation: forge-pulse 1.5s ease-in-out infinite;
}

.core3d__hint {
  padding: 4px 9px;
  border-radius: var(--radius-full);
  background-color: color-mix(in srgb, var(--color-bg-canvas) 66%, transparent);
  color: var(--color-text-secondary);
  font-size: 11px;
  backdrop-filter: blur(6px);
}

.core3d__stages {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.core3d__stage-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding-inline: 8px;
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-md);
  background-color: color-mix(in srgb, var(--color-bg-surface) 88%, transparent);
  color: var(--color-text-secondary);
  font-size: 11px;
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  transition:
    border-color 160ms ease,
    background-color 160ms ease,
    color 160ms ease,
    transform 160ms ease;
}

.core3d__stage-btn:hover {
  border-color: var(--stage-color);
  color: var(--color-text-primary);
  transform: translateY(-1px);
}

.core3d__stage-btn.is-active {
  border-color: var(--stage-color);
  background-color: color-mix(in srgb, var(--stage-color) 16%, var(--color-bg-surface));
  color: var(--color-text-primary);
  box-shadow: 0 0 16px -4px color-mix(in srgb, var(--stage-color) 55%, transparent);
}

.core3d__stage-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--radius-full);
  background-color: var(--stage-color);
  flex: 0 0 auto;
}

@media (max-width: 540px) {
  .core3d__stages {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
