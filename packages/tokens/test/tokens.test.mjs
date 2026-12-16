import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dist = (file) => fileURLToPath(new URL(`../dist/${file}`, import.meta.url));
const read = (file) => readFile(dist(file), 'utf8');

test('tokens.css is emitted with dark default and light override', async () => {
  const css = await read('tokens.css');
  assert.match(css, /:root,\s*\[data-theme='dark'\]/);
  assert.match(css, /\[data-theme='light'\]/);
  assert.ok(css.indexOf("[data-theme='light']") > css.indexOf("[data-theme='dark']"), 'light block must win when both match');
});

test('every declaration resolves to a concrete value (no leftover aliases)', async () => {
  const css = await read('tokens.css');
  const declarations = css.match(/--[a-z0-9-]+:\s*[^;]+;/g) ?? [];
  assert.ok(declarations.length > 200, `expected >200 declarations, got ${declarations.length}`);
  const unresolved = declarations.filter((line) => line.includes('{') || line.includes('undefined'));
  assert.deepEqual(unresolved, []);
});

test('semantic tokens differ between themes', async () => {
  const json = JSON.parse(await read('tokens.json'));
  const canvas = json.tokens['color.bg.canvas'];
  assert.ok(canvas, 'color.bg.canvas must exist');
  assert.notEqual(canvas.values.dark, canvas.values.light);
  assert.equal(json.meta.defaultTheme, 'dark');
  assert.equal(json.meta.spec, 'DTCG 2025.10');
});

test('component tokens reference the semantic layer', async () => {
  const json = JSON.parse(await read('tokens.json'));
  const button = json.tokens['button.height.md'];
  assert.equal(button.layer, 'component');
  assert.equal(button.values.dark, '34px');
  assert.equal(button.cssVar, '--button-height-md');
});

test('primitive layer is not referenced by component tokens', async () => {
  const json = JSON.parse(await read('tokens.json'));
  const layers = new Set(Object.values(json.tokens).map((token) => token.layer));
  assert.deepEqual([...layers].sort(), ['component', 'primitive', 'semantic']);
});

test('type contract exposes a literal union of token names', async () => {
  const dts = await read('tokens.d.ts');
  assert.match(dts, /export type TokenName = \(typeof tokenNames\)\[number\];/);
  assert.match(dts, /'color\.bg\.canvas',/);
});

test('runtime helper maps dotted paths to CSS variables', async () => {
  const js = await read('tokens.js');
  assert.match(js, /export function cssVar/);
  const { cssVar, tokenNames } = await import(pathToFileURL(dist('tokens.js')).href);
  assert.equal(cssVar('color.action.primary.bgHover'), 'var(--color-action-primary-bg-hover)');
  assert.ok(tokenNames.includes('button.radius'));
});

test('docs page renders both themes', async () => {
  const html = await read('tokens.html');
  assert.match(html, /Design Tokens/);
  assert.match(html, /data-theme="dark"/);
  assert.match(html, /tokens\.css/);
});
