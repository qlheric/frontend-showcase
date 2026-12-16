/**
 * Portfolio entry page behaviour: theme toggle (persisted) and copy buttons.
 * No framework — the page is static by design.
 */

const STORAGE_KEY = 'showcase.portfolio.theme';
const root = document.documentElement;
const toggle = document.getElementById('theme-toggle');

function applyTheme(theme) {
  root.dataset.theme = theme;
  if (toggle) {
    const isLight = theme === 'light';
    toggle.setAttribute('aria-pressed', String(isLight));
    const label = toggle.querySelector('.theme-toggle__label');
    if (label) label.textContent = isLight ? '切换到深色' : '切换到浅色';
  }
}

function readStoredTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode, file:// restrictions).
    return null;
  }
}

function storeTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Ignore: the toggle still works for the current session.
  }
}

const initial = readStoredTheme() === 'light' ? 'light' : 'dark';
applyTheme(initial);

toggle?.addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(next);
  storeTheme(next);
});

for (const button of document.querySelectorAll('.copy')) {
  button.addEventListener('click', async () => {
    const command = button.getAttribute('data-copy');
    if (!command) return;
    const original = button.textContent;
    try {
      await navigator.clipboard.writeText(command);
      button.textContent = '已复制';
    } catch {
      button.textContent = '复制失败';
    }
    window.setTimeout(() => {
      button.textContent = original;
    }, 1600);
  });
}
