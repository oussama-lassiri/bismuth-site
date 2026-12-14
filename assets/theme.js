// Run before CSS so the saved palette is already set at first paint.
(() => {
  const key = 'bismuth.theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  let choice;
  try { choice = localStorage.getItem(key) } catch {}
  const root = document.documentElement;
  function apply() {
    const dark = choice === 'dark' || (choice !== 'light' && system.matches);
    const theme = dark ? 'dark' : 'light';
    const changed = theme !== root.dataset.theme;
    root.dataset.theme = theme;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = dark ? '#0b1019' : '#f8f9fc';
    const toggle = document.getElementById('theme');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(dark));
      toggle.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
    }
    if (changed) document.dispatchEvent(new Event('themechange'));
  }
  apply();
  system.addEventListener('change', apply);
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) {
      choice = e.newValue;
      apply();
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.getElementById('theme')?.addEventListener('click', () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, choice) } catch {}
      apply();
    });
  });
})();
