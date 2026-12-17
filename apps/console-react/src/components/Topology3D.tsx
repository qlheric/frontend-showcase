import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { motion } from 'motion/react';
import { formatLatency, formatPercent, formatRate } from '@/domain/format';
import type { RegionBar } from '@/domain/selectors';

export interface Topology3DProps {
  bars: readonly RegionBar[];
  isLive: boolean;
  framesReceived: number;
  selectedRegion: string | null;
  onToggleRegion: (id: string) => void;
}

const LEVEL_COLORS = {
  ok: { css: '#00e5ff', hex: 0x00e5ff },
  warn: { css: '#fbbf24', hex: 0xfbbf24 },
  crit: { css: '#ff4d6d', hex: 0xff4d6d },
} as const;

/** Fixed spherical coordinates for deterministic edge clusters on the 3D globe. */
function regionCoords(index: number, total: number): { lat: number; lon: number } {
  const presets = [
    { lat: 31, lon: 121 }, // 华东
    { lat: 39, lon: 116 }, // 华北
    { lat: 23, lon: 113 }, // 华南
    { lat: 30, lon: 104 }, // 西南
    { lat: 1, lon: 103 },  // 新加坡
    { lat: 37, lon: -122 }, // 美西
  ];
  const preset = presets[index];
  if (preset) return preset;
  if (total <= 0) return { lat: 0, lon: 0 };
  const angle = (index / Math.max(total, 1)) * 360 - 180;
  return { lat: ((index % 3) - 1) * 26, lon: angle };
}

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

export function Topology3D({
  bars,
  isLive,
  framesReceived,
  selectedRegion,
  onToggleRegion,
}: Topology3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barsRef = useRef<readonly RegionBar[]>(bars);
  const liveRef = useRef<boolean>(isLive);
  const [rendererKind, setRendererKind] = useState<'webgl' | 'canvas2d'>('webgl');
  const [dragging, setDragging] = useState(false);

  barsRef.current = bars;
  liveRef.current = isLive;

  useEffect(() => {
    const host = hostRef.valueOf() ? hostRef.current : null;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let rafId = 0;
    let pointerDown = false;
    let lastX = 0;
    let lastY = 0;
    let rotY = -1.95;
    let rotX = 0.34;

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = true;
      setDragging(true);
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDown) return;
      rotY += (e.clientX - lastX) * 0.008;
      rotX = Math.max(-0.7, Math.min(0.85, rotX + (e.clientY - lastY) * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      pointerDown = false;
      setDragging(false);
      canvas.releasePointerCapture?.(e.pointerId);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);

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
        console.debug('[Topology3D] WebGL unavailable, falling back to 3D Canvas2D', error);
        renderer = null;
      }
    }

    let disposeScene: (() => void) | null = null;

    if (renderer) {
      setRendererKind('webgl');
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
      camera.position.set(0, 0.25, 4.9);

      const globeGroup = new THREE.Group();
      scene.add(globeGroup);

      const ambient = new THREE.AmbientLight(0xdbeafe, 1.4);
      const cyanLight = new THREE.PointLight(0x00e5ff, 22, 18);
      cyanLight.position.set(3.2, 2.2, 3.6);
      const amberLight = new THREE.PointLight(0xfbbf24, 14, 18);
      amberLight.position.set(-3.0, -1.8, 2.5);
      scene.add(ambient, cyanLight, amberLight);

      const R = 1.48;
      // Inner translucent obsidian sphere
      const coreGeo = new THREE.SphereGeometry(R * 0.985, 32, 24);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0x081526,
        metalness: 0.45,
        roughness: 0.55,
        transparent: true,
        opacity: 0.88,
      });
      globeGroup.add(new THREE.Mesh(coreGeo, coreMat));

      // Wireframe geodesic shell
      const wireGeo = new THREE.IcosahedronGeometry(R, 2);
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        wireframe: true,
        transparent: true,
        opacity: 0.36,
      });
      globeGroup.add(new THREE.Mesh(wireGeo, wireMat));

      // Orbital radar ring
      const orbitGeo = new THREE.TorusGeometry(R * 1.24, 0.016, 10, 96);
      const orbitMat = new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.72,
      });
      const orbitRing = new THREE.Mesh(orbitGeo, orbitMat);
      orbitRing.rotation.x = Math.PI * 0.44;
      globeGroup.add(orbitRing);

      // Node beacons + cross-region arcs (up to 6 deterministic edge nodes)
      const maxNodes = 6;
      const nodeMeshes: THREE.Mesh[] = [];
      const haloMeshes: THREE.Mesh[] = [];
      const beaconPositions: THREE.Vector3[] = [];
      const pulseCurves: THREE.QuadraticBezierCurve3[] = [];
      const pulseDots: THREE.Mesh[] = [];

      const beaconGeo = new THREE.SphereGeometry(0.075, 16, 16);
      const haloGeo = new THREE.RingGeometry(0.09, 0.145, 24);
      const dotGeo = new THREE.SphereGeometry(0.036, 10, 10);

      for (let i = 0; i < maxNodes; i += 1) {
        const { lat, lon } = regionCoords(i, maxNodes);
        const pos = latLonToVec3(lat, lon, R * 1.02);
        beaconPositions.push(pos);

        const mat = new THREE.MeshStandardMaterial({
          color: 0x00e5ff,
          emissive: 0x00e5ff,
          emissiveIntensity: 0.9,
        });
        const mesh = new THREE.Mesh(beaconGeo, mat);
        mesh.position.copy(pos);
        globeGroup.add(mesh);
        nodeMeshes.push(mesh);

        const hMat = new THREE.MeshBasicMaterial({
          color: 0x00e5ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.65,
        });
        const halo = new THREE.Mesh(haloGeo, hMat);
        halo.position.copy(pos.clone().multiplyScalar(1.015));
        halo.lookAt(pos.clone().multiplyScalar(2));
        globeGroup.add(halo);
        haloMeshes.push(halo);
      }

      const arcMats: THREE.LineBasicMaterial[] = [];
      const arcGeos: THREE.BufferGeometry[] = [];
      for (let i = 0; i < maxNodes; i += 1) {
        const a = beaconPositions[i]!;
        const b = beaconPositions[(i + 1) % Math.max(maxNodes, 1)]!;
        const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(R * 1.48);
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        pulseCurves.push(curve);

        const pts = curve.getPoints(32);
        const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const arcMat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.78,
        });
        globeGroup.add(new THREE.Line(arcGeo, arcMat));
        arcGeos.push(arcGeo);
        arcMats.push(arcMat);

        const dotMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        const dot = new THREE.Mesh(dotGeo, dotMat);
        globeGroup.add(dot);
        pulseDots.push(dot);
      }

      const resize = () => {
        const w = Math.max(host.clientWidth, 240);
        const h = Math.max(host.clientHeight, 180);
        if (h === 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer?.setSize(w, h, false);
      };
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(host);

      const start = performance.now();
      const animate = (now: number) => {
        const t = (now - start) * 0.001;
        if (!pointerDown && !reducedMotion) {
          rotY += liveRef.current ? 0.0036 : 0.001;
        }
        globeGroup.rotation.y = rotY;
        globeGroup.rotation.x = rotX;
        orbitRing.rotation.z = t * 0.35;

        const currentBars = barsRef.current;
        for (let i = 0; i < maxNodes; i += 1) {
          const bar = currentBars[i];
          const mesh = nodeMeshes[i]!;
          const halo = haloMeshes[i]!;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          const hMat = halo.material as THREE.MeshBasicMaterial;
          if (!bar) {
            mesh.visible = false;
            halo.visible = false;
            continue;
          }
          mesh.visible = true;
          halo.visible = true;
          const c = LEVEL_COLORS[bar.level].hex;
          mat.color.setHex(c);
          mat.emissive.setHex(c);
          hMat.color.setHex(c);

          const scale = bar.selected ? 1.55 : bar.dimmed ? 0.72 : 1.05;
          mesh.scale.setScalar(scale);
          const wave = 1 + ((t * 1.4 + i * 0.35) % 1) * (bar.level === 'crit' ? 1.4 : 0.75);
          halo.scale.setScalar(wave * (bar.selected ? 1.3 : 1));
          hMat.opacity = Math.max(0.08, 0.85 - ((t * 1.4 + i * 0.35) % 1) * 0.8);
        }

        pulseCurves.forEach((curve, idx) => {
          const dot = pulseDots[idx]!;
          const u = (t * (liveRef.current ? 0.42 : 0.14) + idx * 0.19) % 1;
          dot.position.copy(curve.getPoint(u));
          const bar = currentBars[idx];
          const dotMat = dot.material as THREE.MeshBasicMaterial;
          if (bar) {
            dot.visible = true;
            dotMat.color.setHex(bar.level === 'ok' ? 0x00e5ff : LEVEL_COLORS[bar.level].hex);
          } else {
            dot.visible = false;
          }
        });

        renderer?.render(scene, camera);
        if (!reducedMotion) {
          rafId = requestAnimationFrame(animate);
        }
      };

      animate(performance.now());

      disposeScene = () => {
        cancelAnimationFrame(rafId);
        observer.disconnect();
        coreGeo.dispose();
        coreMat.dispose();
        wireGeo.dispose();
        wireMat.dispose();
        orbitGeo.dispose();
        orbitMat.dispose();
        beaconGeo.dispose();
        haloGeo.dispose();
        dotGeo.dispose();
        nodeMeshes.forEach((m) => (m.material as THREE.Material).dispose());
        haloMeshes.forEach((m) => (m.material as THREE.Material).dispose());
        pulseDots.forEach((m) => (m.material as THREE.Material).dispose());
        arcGeos.forEach((g) => g.dispose());
        arcMats.forEach((m) => m.dispose());
        renderer?.dispose();
      };
    } else {
      // Deterministic Canvas2D 3D orbital projection fallback
      setRendererKind('canvas2d');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const resize2d = () => {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = Math.max(host.clientWidth, 240);
          const h = Math.max(host.clientHeight, 180);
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
          const w = host.clientWidth || 320;
          const h = host.clientHeight || 200;
          const cx = w / 2;
          const cy = h / 2;
          const r = Math.min(w, h) * 0.36;
          ctx.clearRect(0, 0, w, h);

          // Sphere wireframe rings
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          for (let i = -2; i <= 2; i += 1) {
            ctx.beginPath();
            ctx.ellipse(cx, cy + i * r * 0.28, r * Math.cos(i * 0.32), r * 0.16, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          const currentBars = barsRef.current;
          currentBars.forEach((bar, idx) => {
            const angle = t * (liveRef.current ? 0.45 : 0.1) + (idx / Math.max(currentBars.length, 1)) * Math.PI * 2 + rotY;
            const px = cx + Math.cos(angle) * r * 0.86;
            const py = cy + Math.sin(angle) * r * 0.48;
            const color = LEVEL_COLORS[bar.level].css;
            ctx.beginPath();
            ctx.arc(px, py, bar.selected ? 7 : 5, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
          });

          if (!reducedMotion) {
            rafId = requestAnimationFrame(draw2d);
          }
        };

        draw2d(performance.now());
        disposeScene = () => {
          cancelAnimationFrame(rafId);
          observer.disconnect();
        };
      }
    }

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      disposeScene?.();
    };
  }, []);

  return (
    <section
      className={`panel panel--topo area-topo ${dragging ? 'is-dragging' : ''}`}
      aria-label="3D 边缘拓扑与区域联动指挥台"
    >
      <div className="topo__stage" ref={hostRef}>
        <canvas
          ref={canvasRef}
          className="topo3d__canvas"
          aria-label="可拖拽旋转的 3D 边缘集群脉冲拓扑"
        />
        <div className="topo__overlay">
          <span className="topo__badge mono">
            <span className="topo__dot" aria-hidden="true" />
            {rendererKind === 'webgl' ? '3D WEBGL MESH' : '3D MESH'} · {isLive ? 'LIVE PULSE' : 'REPLAY'}
          </span>
          <span className="topo__meta mono">
            FRAME #{framesReceived} · 拖拽旋转星轨
          </span>
        </div>
      </div>

      <div className="topo__nodes">
        <header className="topo__head">
          <div>
            <h2 className="panel__title">边缘拓扑星轨</h2>
            <p className="panel__sub">点击任意区域节点联动筛选全局遥测与告警</p>
          </div>
          {selectedRegion && (
            <button
              type="button"
              className="topo__reset"
              onClick={() => onToggleRegion(selectedRegion)}
            >
              取消锁定
            </button>
          )}
        </header>

        <div className="topo__grid" role="group" aria-label="区域 3D 节点切换">
          {bars.map((bar) => (
            <motion.button
              key={bar.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              className={`topo__card ${bar.selected ? 'is-selected' : ''} ${bar.dimmed ? 'is-dimmed' : ''}`}
              data-level={bar.level}
              aria-pressed={bar.selected}
              onClick={() => onToggleRegion(bar.id)}
            >
              <div className="topo__card-top">
                <span className="topo__card-name">{bar.name}</span>
                <span className="topo__card-dot" aria-hidden="true" />
              </div>
              <div className="topo__card-metrics mono">
                <span>{formatRate(bar.throughput)}/s</span>
                <span>P95 {formatLatency(bar.p95)}</span>
                <span>ERR {formatPercent(bar.errorRate, 1)}</span>
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    </section>
  );
}
