import type { CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Filter, X } from 'lucide-react';
import { hasSelection, type Selection } from '@/domain/linkage';
import type { RegionDef, ServiceDef } from '@/domain/types';

export interface ScopeBarProps {
  services: readonly ServiceDef[];
  regions: readonly RegionDef[];
  selection: Selection;
  serviceCounts: Record<string, number>;
  regionCounts: Record<string, number>;
  onToggleService: (id: string) => void;
  onToggleRegion: (id: string) => void;
  onClear: () => void;
}

/**
 * Keyboard-accessible equivalent of the chart cross-filter: the same
 * selection state that chart clicks drive is editable here with plain buttons.
 */
export function ScopeBar({
  services,
  regions,
  selection,
  serviceCounts,
  regionCounts,
  onToggleService,
  onToggleRegion,
  onClear,
}: ScopeBarProps) {
  const filtered = hasSelection(selection);

  return (
    <div className="scope" role="region" aria-label="维度筛选">
      <div className="scope__group" role="group" aria-label="按服务筛选">
        <span className="scope__label">服务</span>
        {services.map((service) => {
          const pressed = selection.service === service.id;
          return (
            <button
              key={service.id}
              type="button"
              className="chip"
              aria-pressed={pressed}
              onClick={() => onToggleService(service.id)}
              style={{ '--chip-color': `var(--color-chart-${service.paletteIndex})` } as CSSProperties}
            >
              <i className="chip__dot" aria-hidden="true" />
              <span className="chip__text">{service.name}</span>
              <span className="chip__count">{serviceCounts[service.id] ?? 0}</span>
            </button>
          );
        })}
      </div>

      <div className="scope__group" role="group" aria-label="按区域筛选">
        <span className="scope__label">区域</span>
        {regions.map((region) => {
          const pressed = selection.region === region.id;
          return (
            <button
              key={region.id}
              type="button"
              className="chip chip--region"
              aria-pressed={pressed}
              onClick={() => onToggleRegion(region.id)}
            >
              <span className="chip__text">{region.short}</span>
              <span className="chip__count">{regionCounts[region.id] ?? 0}</span>
            </button>
          );
        })}
      </div>

      <div className="scope__meta">
        <AnimatePresence initial={false} mode="wait">
          {filtered ? (
            <motion.button
              key="clear"
              type="button"
              className="btn btn--ghost btn--sm scope__clear"
              onClick={onClear}
              initial={{ opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
            >
              <X size={13} aria-hidden="true" /> 清除筛选
            </motion.button>
          ) : (
            <motion.span
              key="hint"
              className="scope__hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
            >
              <Filter size={12} aria-hidden="true" /> 图表、告警与表格联动筛选
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
