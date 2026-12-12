/**
 * Vyoma Pocket — app shell, injected by the server into every web app (/apps/<slug>/).
 *  - registers the app's own service worker so it opens offline
 *  - when opened with ?install=1 (from the store's install button), shows a small
 *    install card: the browser's real install prompt where there is one, and clear
 *    steps on iPhone/iPad, Samsung Internet, Firefox and Safari on Mac
 *  - counts a finished install once
 */
(function () {
  var me = document.currentScript;
  var slug = me && me.getAttribute('data-slug');
  var name = (me && me.getAttribute('data-name')) || 'this app';
  var icon = (me && me.getAttribute('data-icon')) || '/assets/icons/pwa/pocket-192.png?v=2';
  if (!slug) return;

  var ua = navigator.userAgent;
  var touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  var isIOS = /iPhone|iPad|iPod/.test(ua) || touchMac;
  var isIPad = /iPad/.test(ua) || touchMac;
  var isAndroid = /Android/.test(ua);
  var isMobile = isIOS || isAndroid;
  var isFirefox = /Firefox|FxiOS/.test(ua);
  var isSamsung = /SamsungBrowser/.test(ua);
  var isEdge = /Edg/.test(ua);
  var isSafariMac = !isIOS && /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua);
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|LinkedInApp|; wv\)/i.test(ua);
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  // ---- Offline support ----
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/apps/' + slug + '/sw.js', { scope: '/apps/' + slug + '/' }).catch(function () {});
    });
  }

  function record() {
    try {
      var k = 'vyoma_installed_' + slug;
      if (localStorage.getItem(k)) return;
      localStorage.setItem(k, '1');
    } catch (e) {}
    try {
      fetch('/api/apps/' + encodeURIComponent(slug) + '/download', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', keepalive: true }).catch(function () {});
    } catch (e) {}
  }

  var deferred = null;
  var card = null;
  var wantsInstall = /[?&]install=1(&|$)/.test(location.search);

  window.addEventListener('appinstalled', function () {
    record();
    deferred = null;
    if (card) render('done');
  });

  if (standalone) {
    record();
    if (wantsInstall) cleanUrl();
    return;
  }
  if (!wantsInstall) return;

  // Keep Chrome's own banner from popping up on top of our card
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    if (card) render('prompt');
  });

  function cleanUrl() {
    try {
      var url = new URL(location.href);
      url.searchParams.delete('install');
      history.replaceState(history.state, '', url.pathname + (url.search || '') + url.hash);
    } catch (e) {}
  }

  // ---- Card UI (self-contained styles so it fits any app) ----
  var CSS =
    '.vp-ins{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;font:15px/1.5 "Instrument Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1A1714}' +
    '.vp-ins__scrim{position:absolute;inset:0;background:rgba(20,17,15,.45);opacity:0;transition:opacity .3s}' +
    '.vp-ins.is-open .vp-ins__scrim{opacity:1}' +
    '.vp-ins__card{position:relative;width:100%;max-width:440px;margin:0 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom,0px));background:#FAF8F5;border-radius:24px 24px 0 0;box-shadow:0 -10px 50px -10px rgba(0,0,0,.35);transform:translateY(100%);transition:transform .4s cubic-bezier(.22,1,.36,1)}' +
    '.vp-ins.is-open .vp-ins__card{transform:none}' +
    '@media (min-width:640px){.vp-ins{align-items:center}.vp-ins__card{border-radius:24px;transform:translateY(20px);opacity:0;transition:transform .35s cubic-bezier(.22,1,.36,1),opacity .25s}.vp-ins.is-open .vp-ins__card{opacity:1}}' +
    '.vp-ins__head{display:flex;align-items:center;gap:14px;margin-bottom:16px;padding-right:36px}' +
    '.vp-ins__icon{width:60px;height:60px;border-radius:16px;box-shadow:0 0 0 1px rgba(26,23,20,.08),0 8px 18px -8px rgba(26,23,20,.4);flex-shrink:0}' +
    '.vp-ins__title{margin:0;font:400 24px/1.1 Newsreader,Georgia,serif;letter-spacing:-.01em}' +
    '.vp-ins__sub{margin:3px 0 0;font-size:13px;color:#6B6560}' +
    '.vp-ins__x{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:1px solid #D9D5CB;background:#FDFCFA;color:#4A4540;font-size:20px;line-height:1;cursor:pointer}' +
    '.vp-ins__steps{list-style:none;margin:0 0 4px;padding:0;display:grid;gap:8px;counter-reset:s}' +
    '.vp-ins__steps li{counter-increment:s;display:grid;grid-template-columns:28px 1fr;gap:12px;align-items:start;padding:12px;border-radius:14px;background:#FDFCFA;border:1px solid #E4DDD2;color:#4A4540}' +
    '.vp-ins__steps li:before{content:counter(s);width:28px;height:28px;border-radius:50%;background:#1A1714;color:#FAF8F5;display:inline-flex;align-items:center;justify-content:center;font:600 12px/1 ui-monospace,monospace}' +
    '.vp-ins__steps b{color:#1A1714}' +
    '.vp-ins__ico{display:inline-flex;vertical-align:-5px;width:22px;height:22px;align-items:center;justify-content:center;border-radius:6px;background:#F2EDE7;border:1px solid #E4DDD2;margin:0 2px}' +
    '.vp-ins__btn{display:flex;width:100%;align-items:center;justify-content:center;gap:8px;min-height:52px;margin-top:12px;border:0;border-radius:999px;background:#F56B00;color:#fff;font:700 16px/1 inherit;font-family:inherit;cursor:pointer;box-shadow:0 14px 30px -14px rgba(245,107,0,.7)}' +
    '.vp-ins__btn:active{transform:scale(.98)}' +
    '.vp-ins__btn--ghost{background:transparent;color:#4A4540;box-shadow:none;border:1px solid #D9D5CB;font-weight:600}' +
    '.vp-ins__note{margin:12px 0 0;font-size:13px;color:#6B6560;text-align:center}' +
    '.vp-ins__ok{display:grid;justify-items:center;text-align:center;gap:8px;padding:6px 0}' +
    '.vp-ins__ok svg{width:54px;height:54px;color:#2F7A4F}' +
    '.vp-ins__arrow{position:fixed;z-index:2147483001;width:44px;height:60px;color:#F56B00;pointer-events:none;animation:vpBob 1.4s ease-in-out infinite}' +
    '@keyframes vpBob{50%{transform:translateY(8px)}}' +
    '@media (prefers-color-scheme:dark){.vp-ins{color:#F3ECE2}.vp-ins__card{background:#1B1714}.vp-ins__sub,.vp-ins__note{color:#A3988B}.vp-ins__steps li{background:#14110F;border-color:#2E2824;color:#D0C6B9}.vp-ins__steps b{color:#F3ECE2}.vp-ins__steps li:before{background:#F3ECE2;color:#14110F}.vp-ins__x,.vp-ins__ico{background:#1F1B18;border-color:#3D352F;color:#D0C6B9}.vp-ins__btn{color:#1A1714;background:#FF8A1F}.vp-ins__btn--ghost{background:transparent;color:#D0C6B9;border-color:#3D352F}}' +
    '@media (prefers-reduced-motion:reduce){.vp-ins__card,.vp-ins__scrim{transition:none}.vp-ins__arrow{animation:none}}';

  var SHARE = '<span class="vp-ins__ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></span>';
  var PLUS = '<span class="vp-ins__ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg></span>';
  var INSTALL = '<span class="vp-ins__ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 7.5v6M9.3 11l2.7 2.7 2.7-2.7M8 20.5h8"/></svg></span>';
  var arrow = null;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function manualSteps() {
    var n = esc(name);
    if (inApp) return ['Tap the <b>&hellip;</b> or <b>&#8942;</b> menu in the corner.', 'Choose <b>Open in ' + (isIOS ? 'Safari' : 'Chrome') + '</b>.', 'Install from there. This in-app browser can&rsquo;t add apps.'];
    if (isIOS) return ['Tap ' + SHARE + ' <b>Share</b> ' + (isIPad ? 'at the top right' : 'in the bar at the bottom') + '.', 'Scroll down and tap <b>Add to Home Screen</b> ' + PLUS + '.', 'Tap <b>Add</b>. ' + n + ' now opens from your Home Screen, offline too.'];
    if (isAndroid && isSamsung) return ['Tap the <b>&#9776;</b> menu at the bottom.', 'Tap <b>Add page to</b> &rarr; <b>Home screen</b>.', 'Tap <b>Add</b>. ' + n + ' appears on your home screen.'];
    if (isAndroid && isFirefox) return ['Tap the <b>&#8942;</b> menu.', 'Tap <b>Install</b> (or <b>Add to Home screen</b>).', 'Confirm. ' + n + ' appears on your home screen.'];
    if (isAndroid) return ['Tap the <b>&#8942;</b> menu in the top corner.', 'Tap <b>Install app</b> (or <b>Add to Home screen</b> &rarr; <b>Install</b>).', 'Confirm. ' + n + ' opens from your home screen like any app.'];
    if (isFirefox) return ['Firefox on computers can&rsquo;t install web apps yet.', 'Open this page in <b>Edge</b> or <b>Chrome</b> to install it, or', 'keep using ' + n + ' right here. It still works offline.'];
    if (isSafariMac) return ['Open the <b>File</b> menu in Safari.', 'Choose <b>Add to Dock&hellip;</b>', 'Click <b>Add</b>. ' + n + ' opens in its own window from the Dock.'];
    return ['Click the ' + INSTALL + ' install icon at the right of the address bar,', 'or open the <b>&#8942;</b> menu &rarr; ' + (isEdge ? '<b>Apps</b> &rarr; <b>Install ' + n + '</b>' : '<b>Cast, save and share</b> &rarr; <b>Install page as app</b>') + '.', 'Click <b>Install</b>. It gets its own window and a desktop shortcut.'];
  }

  function placeArrow() {
    removeArrow();
    if (!isIOS || inApp) return;
    arrow = document.createElement('div');
    arrow.className = 'vp-ins__arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = '<svg viewBox="0 0 44 60" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M22 4v48M8 38l14 16 14-16"/></svg>';
    if (isIPad) { arrow.style.top = '8px'; arrow.style.right = '86px'; arrow.style.transform = 'rotate(180deg)'; }
    else { arrow.style.bottom = 'calc(4px + env(safe-area-inset-bottom,0px))'; arrow.style.left = 'calc(50% - 22px)'; }
    document.body.appendChild(arrow);
  }
  function removeArrow() { if (arrow) { arrow.remove(); arrow = null; } }

  var lastMode = '';
  function render(mode) {
    lastMode = mode;
    var body = card.querySelector('.vp-ins__body');
    var sub = card.querySelector('.vp-ins__sub');
    removeArrow();
    if (mode === 'done') {
      sub.textContent = 'Installed';
      body.innerHTML = '<div class="vp-ins__ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m7.5 12.5 3 3 6-6.5"/></svg><b>' + esc(name) + ' is on your ' + (isMobile ? 'home screen' : 'computer') + '</b><span class="vp-ins__note" style="margin:0">Open it from there any time, even offline.</span></div>' +
        '<button type="button" class="vp-ins__btn vp-ins__btn--ghost" data-vp-close>Keep using it here</button>';
      return;
    }
    if (mode === 'prompt') {
      sub.textContent = 'Free · no ads · works offline';
      body.innerHTML = '<button type="button" class="vp-ins__btn" data-vp-install>Install ' + esc(name) + '</button>' +
        '<button type="button" class="vp-ins__btn vp-ins__btn--ghost" data-vp-close>Not now</button>' +
        '<p class="vp-ins__note">' + (isMobile ? 'Adds an icon to your home screen. No Play Store needed.' : 'Opens in its own window with a ' + (/Windows/.test(ua) ? 'Start menu' : 'desktop') + ' shortcut.') + '</p>';
      return;
    }
    // manual steps
    sub.textContent = isIOS ? 'Two taps in Safari' : (inApp ? 'Open it in your browser' : 'Free · no ads · works offline');
    body.innerHTML = '<ol class="vp-ins__steps">' + manualSteps().map(function (s) { return '<li><span>' + s + '</span></li>'; }).join('') + '</ol>' +
      '<button type="button" class="vp-ins__btn vp-ins__btn--ghost" data-vp-close>' + (isIOS ? 'Got it' : 'Close') + '</button>' +
      (!isIOS && !inApp && !isFirefox && !isSafariMac ? '<p class="vp-ins__note">Already installed? Open ' + esc(name) + ' from your ' + (isMobile ? 'home screen' : 'apps list') + '.</p>' : '');
    placeArrow();
  }

  function close() {
    if (!card) return;
    card.classList.remove('is-open');
    removeArrow();
    var c = card;
    card = null;
    setTimeout(function () { c.remove(); }, 400);
  }

  function open() {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    card = document.createElement('div');
    card.className = 'vp-ins';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'Install ' + name);
    card.innerHTML = '<div class="vp-ins__scrim" data-vp-close></div><div class="vp-ins__card">' +
      '<button type="button" class="vp-ins__x" data-vp-close aria-label="Close">&times;</button>' +
      '<div class="vp-ins__head"><img class="vp-ins__icon" src="' + esc(icon) + '" alt="" width="60" height="60"><div><p class="vp-ins__title">' + (isIOS ? 'Add ' + esc(name) + ' to Home Screen' : 'Install ' + esc(name)) + '</p><p class="vp-ins__sub"></p></div></div>' +
      '<div class="vp-ins__body"></div></div>';
    document.body.appendChild(card);
    card.addEventListener('click', function (e) {
      if (e.target.closest('[data-vp-close]')) { close(); return; }
      if (e.target.closest('[data-vp-install]') && deferred) {
        var d = deferred;
        deferred = null;
        d.prompt();
        d.userChoice.then(function (choice) {
          if (!card) return;
          if (choice && choice.outcome === 'accepted') render('done');
          else close();
        }).catch(close);
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var chromium = !isIOS && !isFirefox && !isSafariMac && !inApp;
    if (deferred) render('prompt');
    else if (chromium) {
      card.querySelector('.vp-ins__body').innerHTML = '<p class="vp-ins__note" style="margin:6px 0 10px">Getting ' + esc(name) + ' ready to install&hellip;</p>';
      // Chrome/Edge/Samsung fire beforeinstallprompt within a moment if it can install; otherwise show steps
      setTimeout(function () { if (card && !deferred) render('manual'); }, 2600);
    } else render('manual');
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (card) card.classList.add('is-open'); watchDialogs(); }); });
  }

  // If the app opens its own dialog later (first-run setup), step aside until it closes
  function watchDialogs() {
    var t = null;
    var busy = false;
    var mo = new MutationObserver(function () { clearTimeout(t); t = setTimeout(sync, 150); });
    function sync() {
      if (!card) { mo.disconnect(); return; }
      var now = appDialogOpen();
      if (now === busy) return;
      busy = now;
      card.classList.toggle('is-open', !busy);
      card.style.visibility = busy ? 'hidden' : '';
      if (busy) removeArrow();
      else if (lastMode === 'manual') placeArrow();
    }
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
    sync();
  }

  // Wait until the app's own first-run dialogs (currency picker etc.) are closed,
  // so the install card never stacks on top of them
  function appDialogOpen() {
    var list = document.querySelectorAll('[role="dialog"][aria-modal="true"], dialog[open]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.closest('.vp-ins')) continue;
      var r = el.getBoundingClientRect();
      var cs = getComputedStyle(el);
      if (r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0) return true;
    }
    return false;
  }

  function openWhenIdle() {
    if (!appDialogOpen()) { open(); return; }
    var mo = new MutationObserver(function () {
      clearTimeout(mo._t);
      mo._t = setTimeout(function () {
        if (!appDialogOpen()) { mo.disconnect(); open(); }
      }, 450);
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
  }

  cleanUrl();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(openWhenIdle, 1200); });
  else setTimeout(openWhenIdle, 1200);
})();
