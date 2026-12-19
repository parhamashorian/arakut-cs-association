(() => {
  'use strict';
  const STORAGE_KEY = 'csaaut-theme-v1';
  const readTheme = () => {
    try { return localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark'; }
    catch (_) { return 'dark'; }
  };
  const refreshThemeUI = () => {
    const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      const nextLabel = theme === 'dark' ? 'حالت روشن' : 'حالت تیره';
      const icon = theme === 'dark' ? '☀' : '☾';
      const iconNode = button.querySelector('.theme-toggle-icon');
      const labelNode = button.querySelector('.theme-toggle-label');
      if (iconNode) iconNode.textContent = icon;
      if (labelNode) labelNode.textContent = nextLabel;
      button.setAttribute('aria-label', `فعال‌سازی ${nextLabel}`);
      button.setAttribute('title', nextLabel);
    });
    document.querySelectorAll('img[data-theme-logo]').forEach((img) => {
      const nextSrc = theme === 'light' ? (img.dataset.logoLight || 'assets/logo-black.webp') : (img.dataset.logoDark || 'assets/logo-white.webp');
      if (img.getAttribute('src') !== nextSrc) img.setAttribute('src', nextSrc);
    });
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', theme === 'light' ? '#f4f7fb' : '#090d1c');
  };
  const setTheme = (theme, persist = true) => {
    const value = theme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = value;
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, value); } catch (_) { /* storage may be disabled */ }
    }
    refreshThemeUI();
  };
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-theme-toggle]');
    if (!button) return;
    event.preventDefault();
    setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  });
  setTheme(readTheme(), false);
  window.refreshThemeUI = refreshThemeUI;
  window.setSiteTheme = (theme) => setTheme(theme, true);
})();
