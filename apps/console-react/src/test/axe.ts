import axe from 'axe-core';
import { expect } from 'vitest';

/**
 * Run axe-core against a rendered subtree. Colour contrast is disabled because
 * happy-dom does not resolve the token stylesheet into computed colours; all
 * other WCAG A/AA rules stay active.
 */
export async function expectNoAxeViolations(container: Element): Promise<void> {
  const results = await axe.run(container, {
    rules: {
      'color-contrast': { enabled: false },
      region: { enabled: false },
    },
  });
  const messages = results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} [${violation.nodes
        .map((node) => node.target.join(' '))
        .join(', ')}]`,
  );
  expect(messages).toEqual([]);
}
