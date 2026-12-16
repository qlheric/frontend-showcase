import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Runs axe-core against a container and fails on critical/serious violations.
 * Colour-contrast is skipped: happy-dom does not resolve CSS custom properties,
 * so contrast results would be meaningless in unit tests. Contrast is covered by
 * the Playwright + axe suite against the real, token-driven stylesheet.
 */
export async function expectNoSeriousA11yViolations(container: Element): Promise<void> {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
      region: { enabled: false },
    },
  });

  const blocking = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );

  expect(
    blocking.map((violation) => `${violation.id}: ${violation.help} (${violation.nodes.length} node(s))`),
  ).toEqual([]);
}
