import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Runs axe-core against a mounted container and fails on serious/critical
 * violations. Colour contrast is disabled because happy-dom does not resolve
 * CSS custom properties; the `region` landmark rule is disabled because views
 * are mounted in isolation without the app shell.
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
