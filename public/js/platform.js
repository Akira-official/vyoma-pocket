/**
 * Vyoma Pocket — browser side of the install flow.
 * Refines the device the server guessed (iPads, touch Macs), re-renders install
 * panels if the guess was wrong, and handles QR "send to phone", copy link,
 * the sticky install bar, download counting and the line-art draw-in.
 */
window.VyomaPlatform = (function () {
  var V = window.VyomaInstall;
  var device = V.detect(navigator.userAgent, { touchPoints: navigator.maxTouchPoints || 0 });
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  var stickyObserver = null;
  var artObserver = null;
  var qrLib = null;

  function key(d) { return d.os + (d.ipad ? '-ipad' : ''); }

  function matchesServer() {
    var boot = window.__VYOMA_BOOT__;
    return !boot || !boot.device || key(boot.device) === key(device);
  }

  function currentApp() {
    var view = document.querySelector('[data-app-slug]');
    if (!view) return null;
    var slug = view.getAttribute('data-app-slug');
    return (window.VyomaState.get().apps || []).find(function (a) { return a.slug === slug; }) || null;
  }

  // ---------- QR code (loaded only when someone asks for it) ----------
  function loadQr() {
    if (qrLib) return qrLib;
    qrLib = new Promise(function (resolve, reject) {
      if (window.qrcode) return resolve(window.qrcode);
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
      s.async = true;
      s.onload = function () { window.qrcode ? resolve(window.qrcode) : reject(new Error('qr')); };
      s.onerror = function () { qrLib = null; reject(new Error('qr')); };
      document.head.appendChild(s);
    });
    return qrLib;
  }

  function toggleQr(btn) {
    var row = btn.closest('.device-row');
    var existing = row.querySelector('.qr-pop');
    if (existing) {
      existing.remove();
      btn.setAttribute('aria-expanded', 'false');
      return;
    }
    var os = btn.getAttribute('data-qr-toggle');
    var url = location.origin + location.pathname;
    var pop = document.createElement('div');
    pop.className = 'qr-pop';
    pop.innerHTML = '<div class="qr-pop__code" aria-hidden="true">&hellip;</div><p><strong>Scan with your ' + (os === 'ios' ? 'iPhone or iPad' : 'Android phone') + ' camera</strong>This page opens on your phone with the install button for it. Phone builds never download to a computer.</p>';
    row.appendChild(pop);
    btn.setAttribute('aria-expanded', 'true');
    loadQr().then(function (qrcode) {
      var qr = qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      pop.querySelector('.qr-pop__code').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    }).catch(function () {
      pop.querySelector('.qr-pop__code').textContent = 'QR unavailable';
      pop.querySelector('p').innerHTML = '<strong>Open this link on your phone</strong>' + window.VyomaUtils.escapeHTML(url);
    });
  }

  function copyLink() {
    var url = location.origin + location.pathname;
    var done = function () { window.showToast('Link copied', 'Open it on your other device to install there.', 'success'); };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done).catch(function () { window.prompt('Copy this link', url); });
    } else {
      window.prompt('Copy this link', url);
    }
  }

  // ---------- Install sheet (in-app browsers, Firefox on computers) ----------
  function openSheet(app, opts) {
    var U = window.VyomaUtils;
    var sheet = document.getElementById('install-sheet');
    if (!sheet) return;
    var title = app ? U.splitName(app.name).title : 'Pocket';
    var info = opts.steps || V.steps(device, title);
    document.getElementById('install-sheet-title').innerHTML = info.title;
    document.getElementById('install-sheet-sub').textContent = opts.sub || ('Free · ' + V.osName(device));
    document.getElementById('install-sheet-icon').src = (app && app.icon) || '/assets/icons/pwa/pocket-192.png?v=2';
    document.getElementById('install-sheet-steps').innerHTML = info.items.map(function (s) { return '<li><span>' + s + '</span></li>'; }).join('');
    document.getElementById('install-sheet-note').innerHTML = opts.note || '';
    document.getElementById('install-sheet-actions').innerHTML = opts.actions || '';
    sheet.classList.add('is-open');
    sheet.setAttribute('aria-hidden', 'false');
    document.documentElement.style.overflow = 'hidden';
    var close = sheet.querySelector('.sheet__close');
    if (close) close.focus({ preventScroll: true });
  }

  function closeSheet() {
    var sheet = document.getElementById('install-sheet');
    if (!sheet || !sheet.classList.contains('is-open')) return;
    sheet.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    document.documentElement.style.overflow = '';
  }

  function onInstallClick(e, a) {
    var slug = a.getAttribute('data-install-app');
    var app = (window.VyomaState.get().apps || []).find(function (x) { return x.slug === slug; });
    var href = a.getAttribute('href');
    // Apps inside Instagram / Facebook etc. can't install anything: send people to a real browser
    if (device.inApp) {
      e.preventDefault();
      openSheet(app, {
        steps: { title: 'Open in your browser first', items: ['Tap the <strong>&hellip;</strong> or <strong>&#8942;</strong> menu in the corner.', 'Choose <strong>Open in ' + (device.os === 'ios' ? 'Safari' : 'Chrome') + '</strong> (or <strong>Open in browser</strong>).', 'Press the install button again there.'] },
        sub: 'This in-app browser can’t install apps',
        actions: '<button type="button" class="btn btn-secondary btn-block" data-copy-link>Copy link instead</button>'
      });
      return;
    }
    // Firefox on computers can't install web apps: explain instead of a dead end
    if (!device.mobile && device.browser === 'firefox') {
      e.preventDefault();
      openSheet(app, {
        actions: '<a class="btn btn-accent btn-block" href="' + href.replace(/[?&]install=1/, '') + '" target="_blank" rel="noopener" data-launch="' + slug + '">Use it in Firefox</a>'
      });
    }
    // Everyone else: the link opens the app, which shows its own install prompt
  }

  // ---------- Re-render install UI if the server guessed the device wrong ----------
  function refreshInstallUi() {
    var app = currentApp();
    if (!app) return;
    var k = key(device);
    var slot = document.querySelector('[data-install-slot]');
    var panel = slot && slot.querySelector('[data-install-panel]');
    if (slot && panel && panel.getAttribute('data-device') !== k) slot.innerHTML = V.panel(app, device);
    var rowsSlot = document.querySelector('[data-devices-slot]');
    var rows = rowsSlot && rowsSlot.querySelector('[data-device-rows]');
    if (rowsSlot && rows && rows.getAttribute('data-device') !== k) rowsSlot.innerHTML = V.deviceRows(app, device);
    var stickySlot = document.querySelector('[data-sticky-slot]');
    var sticky = stickySlot && stickySlot.querySelector('[data-sticky-install]');
    if (stickySlot && (!sticky || sticky.getAttribute('data-device') !== k)) stickySlot.innerHTML = V.stickyBar(app, device);
  }

  // ---------- Sticky install bar: appears once the main button scrolls away ----------
  function setupSticky() {
    if (stickyObserver) { stickyObserver.disconnect(); stickyObserver = null; }
    document.body.classList.remove('has-sticky-install');
    var panel = document.querySelector('[data-install-panel]');
    var bar = document.querySelector('[data-sticky-install]');
    if (!panel || !bar || !('IntersectionObserver' in window)) return;
    stickyObserver = new IntersectionObserver(function (entries) {
      var e = entries[0];
      var show = !e.isIntersecting && e.boundingClientRect.top < 0;
      bar.classList.toggle('is-visible', show);
      document.body.classList.toggle('has-sticky-install', show);
    }, { threshold: 0 });
    stickyObserver.observe(panel);
  }

  // ---------- Line art draws itself once ----------
  function setupArt() {
    var arts = document.querySelectorAll('.art--draw:not(.is-drawn)');
    if (!arts.length) return;
    if (!('IntersectionObserver' in window) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      arts.forEach(function (el) { el.classList.add('is-drawn'); });
      return;
    }
    if (!artObserver) {
      artObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-drawn');
            artObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px' });
    }
    arts.forEach(function (el) {
      // Give the browser one frame so the "undrawn" state paints first
      requestAnimationFrame(function () { artObserver.observe(el); });
    });
  }

  // Someone followed a phone/computer build link on the wrong device; the server sent them here
  function wrongDeviceNotice() {
    var m = /[?&]wrong-device=(apk|exe)/.exec(location.search);
    if (!m) return;
    try {
      var url = new URL(location.href);
      url.searchParams.delete('wrong-device');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    } catch (e) {}
    var isApk = m[1] === 'apk';
    setTimeout(function () {
      window.showToast(
        isApk ? 'That file is for Android phones' : 'That file is for Windows PCs',
        'Here is the version for your ' + V.noun(device) + ' instead.',
        'info'
      );
    }, 400);
  }

  function afterRender() {
    wrongDeviceNotice();
    refreshInstallUi();
    setupSticky();
    setupArt();
    var sys = document.getElementById('report-system');
    if (sys && !sys.value) sys.value = V.osName(device) + ', ' + V.browserName(device);
  }

  function recordOnce(slug) {
    try {
      var k = 'vyoma_launched_' + slug;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
    } catch (err) {}
    window.VyomaAPI.recordDownload(slug).catch(function () {});
  }

  function init() {
    window.VyomaState.setDevice(device);
    document.documentElement.setAttribute('data-device', key(device));
    if (standalone) document.documentElement.classList.add('is-standalone');

    document.addEventListener('click', function (e) {
      var t = e.target;
      var a;
      if ((a = t.closest('[data-qr-toggle]'))) { e.preventDefault(); toggleQr(a); return; }
      if ((a = t.closest('[data-copy-link]'))) { e.preventDefault(); copyLink(); return; }
      if (t.closest('[data-sheet-close]')) { closeSheet(); return; }
      if ((a = t.closest('[data-install-app]'))) { onInstallClick(e, a); return; }
      if ((a = t.closest('[data-download-slug]'))) {
        window.VyomaAPI.recordDownload(a.getAttribute('data-download-slug')).catch(function () {});
        window.showToast('Download started', 'Open the file when it finishes to install.', 'download');
        return;
      }
      if ((a = t.closest('[data-launch]'))) { recordOnce(a.getAttribute('data-launch')); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  }

  return {
    init: init,
    device: function () { return device; },
    isStandalone: function () { return standalone; },
    matchesServer: matchesServer,
    afterRender: afterRender,
    openSheet: openSheet,
    closeSheet: closeSheet
  };
})();
