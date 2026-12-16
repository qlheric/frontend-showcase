import { motion, useReducedMotion } from 'motion/react';
import { Info } from 'lucide-react';
import { buildSparklineGeometry } from '@/charts/sparkline';
import { formatSignedPercent, formatSignedPoints } from '@/domain/format';
import type { KpiDatum } from '@/domain/selectors';
import { Tip } from './ui/Tooltip';

function Sparkline({ values, tone }: { values: number[]; tone: KpiDatum['tone'] }) {
  const { line, area } = buildSparklineGeometry(values, 96, 28, 2);
  return (
    <svg
      className="sparkline"
      data-tone={tone}
      viewBox="0 0 96 28"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {area ? <path d={area} className="sparkline__area" /> : null}
      {line ? <path d={line} className="sparkline__line" vectorEffect="non-scaling-stroke" /> : null}
    </svg>
  );
}

function KpiTile({ datum, animate }: { datum: KpiDatum; animate: boolean }) {
  const deltaText =
    datum.delta === null
      ? null
      : datum.deltaUnit === 'pp'
        ? formatSignedPoints(datum.delta)
        : formatSignedPercent(datum.delta);
  const deltaTone =
    datum.delta === null || Math.abs(datum.delta) < 1e-9 ? 'flat' : datum.delta > 0 ? 'up' : 'down';

  return (
    <article className="kpi" data-tone={datum.tone} data-kpi={datum.id}>
      <header className="kpi__head">
        <h3 className="kpi__label">{datum.label}</h3>
        <Tip content={datum.hint}>
          <button type="button" className="kpi__info" aria-label={`${datum.label}说明`}>
            <Info size={13} aria-hidden="true" />
          </button>
        </Tip>
      </header>

      <div className="kpi__value-row">
        <motion.span
          key={datum.display}
          className="kpi__value"
          initial={animate ? { opacity: 0.35, y: -3 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
        >
          {datum.display}
        </motion.span>
        <span className="kpi__unit">{datum.unit}</span>
      </div>

      <footer className="kpi__foot">
        <span className="kpi__delta" data-tone={deltaTone}>
          {deltaText ?? datum.footnote}
        </span>
        {deltaText ? <span className="kpi__footnote">{datum.footnote}</span> : null}
        <Sparkline values={datum.trend} tone={datum.tone} />
      </footer>
    </article>
  );
}

export function KpiStrip({ items }: { items: KpiDatum[] }) {
  const reduce = useReducedMotion();
  const animate = !reduce;
  return (
    <section className="kpis area-kpis" aria-label="关键指标">
      {items.map((item) => (
        <KpiTile key={item.id} datum={item} animate={animate} />
      ))}
    </section>
  );
}
