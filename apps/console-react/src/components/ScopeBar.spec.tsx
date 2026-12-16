import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { REGIONS, SERVICES } from '@/domain/catalog';
import { emptySelection } from '@/domain/linkage';
import { expectNoAxeViolations } from '@/test/axe';
import { ScopeBar } from './ScopeBar';

function setup(selection = emptySelection) {
  const onToggleService = vi.fn();
  const onToggleRegion = vi.fn();
  const onClear = vi.fn();
  const view = render(
    <ScopeBar
      services={SERVICES}
      regions={REGIONS}
      selection={selection}
      serviceCounts={{ gateway: 42 }}
      regionCounts={{ east: 17 }}
      onToggleService={onToggleService}
      onToggleRegion={onToggleRegion}
      onClear={onClear}
    />,
  );
  return { ...view, onToggleService, onToggleRegion, onClear };
}

describe('ScopeBar', () => {
  it('renders one toggle button per service and region with counts', async () => {
    setup();
    const serviceGroup = screen.getByRole('group', { name: '按服务筛选' });
    const regionGroup = screen.getByRole('group', { name: '按区域筛选' });
    expect(serviceGroup.querySelectorAll('button')).toHaveLength(SERVICES.length);
    expect(regionGroup.querySelectorAll('button')).toHaveLength(REGIONS.length);
    expect(screen.getByRole('button', { name: /API 网关 42/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /华东 17/ })).toBeInTheDocument();
    expect(screen.getByText(/图表、告警与表格联动筛选/)).toBeInTheDocument();
  });

  it('calls the toggle callbacks on click', async () => {
    const user = userEvent.setup();
    const { onToggleService, onToggleRegion } = setup();
    await user.click(screen.getByRole('button', { name: /API 网关/ }));
    expect(onToggleService).toHaveBeenCalledWith('gateway');
    await user.click(screen.getByRole('button', { name: /新加坡/ }));
    expect(onToggleRegion).toHaveBeenCalledWith('sg');
  });

  it('reflects the active selection with aria-pressed and offers a clear action', async () => {
    const user = userEvent.setup();
    const { onClear } = setup({ service: 'gateway', region: 'east' });
    expect(screen.getByRole('button', { name: /API 网关/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /账本引擎/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /华东/ })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /清除筛选/ }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('has no detectable accessibility violations', async () => {
    const { container } = setup({ service: 'ledger', region: 'eu' });
    await expectNoAxeViolations(container);
  });
});
