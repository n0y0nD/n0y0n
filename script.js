// Follows the device setting until the visitor picks a theme, then remembers the pick.
const root = document.documentElement;
const themeButton = document.querySelector('.theme');
const system = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches);
const syncTheme = () => themeButton.setAttribute('aria-pressed', isDark());
themeButton.addEventListener('click', () => {
  root.classList.add('switching'); // no colour fades, so the whole page changes at once
  root.dataset.theme = isDark() ? 'light' : 'dark';
  getComputedStyle(root).color;
  setTimeout(() => root.classList.remove('switching'), 50);
  try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  syncTheme();
});
system.addEventListener('change', syncTheme);
syncTheme();
