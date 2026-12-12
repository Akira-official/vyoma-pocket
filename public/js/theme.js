/**
 * Vyoma Pocket — Universal High-Performance Theme Engine
 * Supports: Default Browser/OS Theme Preference, Manual Interactive Toggle,
 * Dynamic OS Theme Change Listener, and Persistent Storage.
 */
window.VyomaTheme = (function () {
  var STORAGE_KEY = 'vyoma_theme';
  var mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function getSystemPreference() {
    return mediaQuery.matches ? 'dark' : 'light';
  }

  function getStoredPreference() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function getEffectiveTheme() {
    var stored = getStoredPreference();
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
    return getSystemPreference();
  }

  function applyTheme(theme, isUserAction) {
    var root = document.documentElement;
    root.setAttribute('data-theme', theme);

    // Sync browser UI / mobile status bar
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
      m.setAttribute('content', theme === 'dark' ? '#14110F' : '#FAF8F5');
    });

    // Sync button tooltips and labels
    updateButtons(theme);

    // Notify any listening components / iframes
    window.dispatchEvent(new CustomEvent('vyoma_theme_changed', { detail: { theme: theme, userInitiated: !!isUserAction } }));


  }

  function updateButtons(theme) {
    var desktopBtn = document.getElementById('theme-toggle-btn');
    if (desktopBtn) {
      desktopBtn.setAttribute('title', theme === 'dark' ? 'Light theme' : 'Dark theme');
      desktopBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }

    var mobileSun = document.querySelector('.mobile-theme-icon-sun');
    var mobileMoon = document.querySelector('.mobile-theme-icon-moon');
    var mobileText = document.getElementById('mobile-theme-text');
    if (mobileSun && mobileMoon) {
      if (theme === 'dark') {
        mobileSun.style.display = 'block';
        mobileMoon.style.display = 'none';
        if (mobileText) mobileText.textContent = 'Light';
      } else {
        mobileSun.style.display = 'none';
        mobileMoon.style.display = 'block';
        if (mobileText) mobileText.textContent = 'Dark';
      }
    }
  }

  function toggle() {
    var current = getEffectiveTheme();
    var next = current === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (e) {}
    applyTheme(next, true);
  }

  function init() {
    var effective = getEffectiveTheme();
    applyTheme(effective, false);

    // Listen for OS/Browser Theme changes dynamically
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', function (e) {
        var stored = getStoredPreference();
        // If user hasn't explicitly set a fixed preference or chose system
        if (!stored || stored === 'system') {
          applyTheme(e.matches ? 'dark' : 'light', false);
        }
      });
    }

    // Bind click events on desktop and mobile buttons
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('#theme-toggle-btn, #mobile-theme-btn');
      if (btn) {
        e.preventDefault();
        toggle();
      }
    });
  }

  return {
    init: init,
    toggle: toggle,
    getTheme: getEffectiveTheme,
    applyTheme: applyTheme
  };
})();
