/**
 * Vyoma Pocket — device detection and the "right download for this device" logic.
 * Runs on the server (from the User-Agent, so the first paint is already correct)
 * and in the browser (which refines it, e.g. iPads that report a Mac user agent).
 *
 * Rules:
 *  - Phones only ever see phone builds (APK on Android), computers only see computer
 *    builds (EXE on Windows). Builds for other devices are never offered as downloads;
 *    those rows show a QR code or a copy-link instead.
 *  - Without a native build, every device can install the web app from the browser
 *    (home screen on phones, its own window on computers) and it keeps working offline.
 */
(function (root) {
  var U = root.VyomaUtils;

  function detect(ua, hints) {
    ua = String(ua || '');
    hints = hints || {};
    var d = { os: 'other', mobile: false, browser: 'other', inApp: false, ipad: false };
    if (/Android/i.test(ua)) { d.os = 'android'; d.mobile = true; }
    else if (/iPhone|iPod/i.test(ua)) { d.os = 'ios'; d.mobile = true; }
    else if (/iPad/i.test(ua)) { d.os = 'ios'; d.mobile = true; d.ipad = true; }
    else if (/CrOS/.test(ua)) d.os = 'chromeos';
    else if (/Windows NT|Win64|WOW64/i.test(ua)) d.os = 'windows';
    else if (/Macintosh|Mac OS X/i.test(ua)) d.os = 'mac';
    else if (/Linux|X11/i.test(ua)) d.os = 'linux';
    // iPadOS 13+ says "Macintosh"; only the browser can tell by touch support
    if (d.os === 'mac' && hints.touchPoints > 1) { d.os = 'ios'; d.mobile = true; d.ipad = true; }

    if (/EdgA?\/|EdgiOS/.test(ua)) d.browser = 'edge';
    else if (/SamsungBrowser/.test(ua)) d.browser = 'samsung';
    else if (/OPR\/|Opera|OPiOS/.test(ua)) d.browser = 'opera';
    else if (/Firefox|FxiOS/.test(ua)) d.browser = 'firefox';
    else if (/CriOS/.test(ua)) d.browser = 'chrome';
    else if (/Chrome\//.test(ua)) d.browser = 'chrome';
    else if (/Safari\//.test(ua)) d.browser = 'safari';
    d.inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|LinkedInApp|; wv\)/i.test(ua);
    return d;
  }

  var OS = {
    android: { name: 'Android', noun: 'phone' },
    ios: { name: 'iPhone', noun: 'iPhone' },
    windows: { name: 'Windows', noun: 'PC' },
    mac: { name: 'Mac', noun: 'Mac' },
    linux: { name: 'Linux', noun: 'computer' },
    chromeos: { name: 'Chromebook', noun: 'Chromebook' },
    other: { name: 'this device', noun: 'device' }
  };

  function osName(d) { return d.ipad ? 'iPad' : (OS[d.os] || OS.other).name; }
  function noun(d) { return d.ipad ? 'iPad' : (OS[d.os] || OS.other).noun; }
  function isPhone(os) { return os === 'android' || os === 'ios'; }

  var BROWSERS = { chrome: 'Chrome', edge: 'Edge', samsung: 'Samsung Internet', opera: 'Opera', firefox: 'Firefox', safari: 'Safari', other: 'your browser' };
  function browserName(d) { return BROWSERS[d.browser] || BROWSERS.other; }

  // Small inline icons (kept here so the server can render them too)
  function svg(p, filled) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" ' + (filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"') + ' aria-hidden="true">' + p + '</svg>';
  }
  var ICON = {
    android: svg('<path d="M6.5 10.5h11v7a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M6.5 10a5.5 5.5 0 0 1 11 0M8.5 5.5 7.4 3.8M15.5 5.5l1.1-1.7M9.5 8h.01M14.5 8h.01"/>'),
    ios: svg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.5h3"/>'),
    windows: svg('<path d="M3 5.6 10.4 4.6v6.9H3zM11.4 4.4 21 3v8.5h-9.6zM3 12.5h7.4v6.9L3 18.4zM11.4 12.5H21V21l-9.6-1.3z"/>', true),
    mac: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M1.5 19.5h21"/>'),
    linux: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 9l2.5 2L7 13M12 13h4"/>'),
    chromeos: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M1.5 19.5h21"/>'),
    other: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>'),
    web: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>'),
    download: svg('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
    plusSquare: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>'),
    install: svg('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 7.5v6M9.3 11l2.7 2.7 2.7-2.7M8 20.5h8"/>'),
    share: svg('<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>'),
    qr: svg('<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.5v2.5M20.5 14v.01M14 20.5h.01M17.5 17.5h3v3"/>'),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    open: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    check: svg('<path d="m5 12 5 5 9-10"/>'),
    shield: svg('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
    dots: svg('<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>', true)
  };

  // The binaries an app really has. The server already drops fake or missing files.
  function builds(app) {
    var b = (app && app.binaries) || {};
    var web = U.safeUrl(b.webUrl, '');
    if (!web && app && U.isLive(app)) web = '/apps/' + U.escapeHTML(app.slug) + '/';
    return { web: web, apk: U.safeUrl(b.apkUrl, ''), exe: U.safeUrl(b.exeUrl, '') };
  }

  function installUrl(web) {
    return web ? web + (web.indexOf('?') === -1 ? '?' : '&') + 'install=1' : '';
  }

  /**
   * The single best action for this device.
   * kind: apk | exe | pwa | ios | open | none
   */
  function plan(app, d) {
    var b = builds(app);
    var title = U.splitName(app.name).title;
    var bin = (app && app.binaries) || {};
    var apkSize = bin.apkSize ? ' · ' + U.escapeHTML(bin.apkSize) : '';
    var exeSize = bin.exeSize ? ' · ' + U.escapeHTML(bin.exeSize) : '';
    if (!U.isLive(app) || !b.web && !b.apk && !b.exe) {
      return { kind: 'none', label: 'Not released yet', sub: 'It will appear here when it ships', icon: ICON.other };
    }
    if (d.os === 'android') {
      if (b.apk) return { kind: 'apk', href: b.apk, label: 'Download for Android', sub: 'APK' + apkSize + ' · Android 7 or later', icon: ICON.android };
      return { kind: 'pwa', href: installUrl(b.web), label: 'Install on your phone', sub: 'Adds ' + U.escapeHTML(title) + ' to your home screen · no Play Store needed', icon: ICON.plusSquare };
    }
    if (d.os === 'ios') {
      return { kind: 'ios', href: installUrl(b.web), label: 'Add to ' + (d.ipad ? 'iPad' : 'iPhone') + ' home screen', sub: 'Opens like an app · works offline', icon: ICON.plusSquare };
    }
    if (d.os === 'windows') {
      if (b.exe) return { kind: 'exe', href: b.exe, label: 'Download for Windows', sub: 'Installer' + exeSize + ' · Windows 10 or later', icon: ICON.windows };
      return { kind: 'pwa', href: installUrl(b.web), label: 'Install on this PC', sub: 'Own window, Start menu shortcut, works offline', icon: ICON.install };
    }
    if (d.os === 'mac' || d.os === 'linux' || d.os === 'chromeos') {
      return { kind: 'pwa', href: installUrl(b.web), label: 'Install on this ' + noun(d), sub: 'Own window and dock shortcut · works offline', icon: ICON.install };
    }
    return { kind: 'open', href: b.web, label: 'Open ' + U.escapeHTML(title), sub: 'Runs right in your browser', icon: ICON.web };
  }

  function actionAttrs(p, slug) {
    var s = U.escapeHTML(slug);
    if (p.kind === 'apk' || p.kind === 'exe') return ' href="' + p.href + '" download data-download-slug="' + s + '" data-install-kind="' + p.kind + '"';
    if (p.kind === 'pwa' || p.kind === 'ios') return ' href="' + p.href + '" data-install-app="' + s + '" data-install-kind="' + p.kind + '"';
    if (p.kind === 'open') return ' href="' + p.href + '" target="_blank" rel="noopener" data-launch="' + s + '"';
    return '';
  }

  function mainButton(app, d) {
    var p = plan(app, d);
    if (p.kind === 'none') {
      return '<span class="install-main install-main--muted"><span class="install-main__icon">' + p.icon + '</span><span class="install-main__text"><strong>' + p.label + '</strong><span>' + p.sub + '</span></span></span>';
    }
    return '<a class="install-main"' + actionAttrs(p, app.slug) + '>' +
      '<span class="install-main__icon">' + p.icon + '</span>' +
      '<span class="install-main__text"><strong>' + p.label + '</strong><span>' + p.sub + '</span></span>' +
    '</a>';
  }

  // Install panel for the app page
  function panel(app, d) {
    var b = builds(app);
    var live = U.isLive(app);
    var p = plan(app, d);
    var openBtn = live && b.web && p.kind !== 'open'
      ? '<a href="' + b.web + '" target="_blank" rel="noopener" class="btn btn-secondary" data-launch="' + U.escapeHTML(app.slug) + '">' + ICON.open + 'Open in browser</a>'
      : '';
    var hint = '';
    if (p.kind === 'pwa' || p.kind === 'ios') hint = 'Installs straight from ' + (d.os === 'ios' ? 'Safari' : 'your browser') + ' in a few seconds. No account, no ads, nothing to update by hand.';
    else if (p.kind === 'apk') hint = 'Open the file when it finishes. If Android asks, allow installs from your browser once. Prefer no download? <a href="' + installUrl(b.web) + '" data-install-app="' + U.escapeHTML(app.slug) + '" data-install-kind="pwa">Add it to your home screen</a> instead.';
    else if (p.kind === 'exe') hint = 'Run the installer when it finishes. It installs for you only, no admin needed. If SmartScreen appears, choose More info, then Run anyway. Or <a href="' + installUrl(b.web) + '" data-install-app="' + U.escapeHTML(app.slug) + '" data-install-kind="pwa">install from your browser</a>.';
    else if (p.kind === 'open') hint = 'Works in any modern browser, and keeps working offline after the first visit.';
    return (
      '<div class="install-panel" data-install-panel data-device="' + d.os + (d.ipad ? '-ipad' : '') + '">' +
        '<div class="install-panel__device"><span class="install-panel__device-icon">' + (ICON[d.os] || ICON.other) + '</span>' +
          '<span>' + (d.os === 'other' ? 'Pick your device below' : 'For your <strong>' + osName(d) + '</strong>') + ' &middot; <a href="#devices" class="install-panel__more">Other devices</a></span></div>' +
        '<div class="install-panel__row">' + mainButton(app, d) + openBtn + '</div>' +
        (hint ? '<p class="install-panel__hint">' + ICON.shield + '<span>' + hint + '</span></p>' : '') +
      '</div>'
    );
  }

  // Every platform with what it means on *this* device
  var ROWS = [
    { os: 'android', name: 'Android phones', how: 'Install from Chrome' },
    { os: 'ios', name: 'iPhone & iPad', how: 'Add to Home Screen from Safari' },
    { os: 'windows', name: 'Windows PC', how: 'Install from Edge or Chrome' },
    { os: 'mac', name: 'Mac', how: 'Install from Chrome, Edge or Safari' },
    { os: 'linux', name: 'Linux & Chromebook', how: 'Install from Chrome' },
    { os: 'web', name: 'Any browser', how: 'No install needed' }
  ];

  function deviceRows(app, d) {
    var b = builds(app);
    var live = U.isLive(app);
    var slug = U.escapeHTML(app.slug);
    var here = d.os === 'chromeos' ? 'linux' : d.os;
    return '<ul class="device-list" data-device-rows data-device="' + d.os + (d.ipad ? '-ipad' : '') + '">' + ROWS.map(function (r) {
      var current = r.os === here;
      var how = r.how;
      if (r.os === 'android' && b.apk) how = 'APK download, or install from Chrome';
      if (r.os === 'windows' && b.exe) how = 'Windows installer (.exe)';
      var action = '';
      if (!live) {
        action = '<span class="device-row__action" aria-disabled="true">Soon</span>';
      } else if (r.os === 'web') {
        action = '<a class="device-row__action" href="' + b.web + '" target="_blank" rel="noopener" data-launch="' + slug + '">Open ' + ICON.open + '</a>';
      } else if (current) {
        var p = plan(app, d);
        action = '<a class="device-row__action device-row__action--primary"' + actionAttrs(p, app.slug) + '>' + (p.kind === 'apk' || p.kind === 'exe' ? 'Download' : 'Install') + '</a>';
      } else if (isPhone(r.os) && !d.mobile) {
        // On a computer: never hand out the phone build, send it to the phone instead
        action = '<button type="button" class="device-row__action" data-qr-toggle="' + r.os + '" aria-expanded="false">' + ICON.qr + 'Send to phone</button>';
      } else {
        action = '<button type="button" class="device-row__action" data-copy-link>' + ICON.link + 'Copy link</button>';
      }
      return '<li class="device-row' + (current ? ' is-current' : '') + '" data-os="' + r.os + '">' +
        '<span class="device-row__icon">' + (r.os === 'web' ? ICON.web : ICON[r.os]) + '</span>' +
        '<span class="device-row__text"><strong>' + r.name + (current ? ' <span class="device-row__you">this device</span>' : '') + '</strong><span>' + how + '</span></span>' +
        action +
      '</li>';
    }).join('') + '</ul>';
  }

  function stickyBar(app, d) {
    var p = plan(app, d);
    var n = U.splitName(app.name);
    if (p.kind === 'none') return '';
    var label = { apk: 'Download', exe: 'Download', pwa: 'Install', ios: 'Add to Home', open: 'Open' }[p.kind] || 'Get';
    return '<div class="sticky-install" data-sticky-install data-device="' + d.os + (d.ipad ? '-ipad' : '') + '">' +
      '<img class="app-icon app-icon--sm" src="' + U.safeUrl(app.icon, '/assets/images/logo.png') + '" alt="" width="44" height="44">' +
      '<span class="sticky-install__name"><strong>' + U.escapeHTML(n.title) + '</strong><span>Free &middot; ' + osName(d) + '</span></span>' +
      '<a class="btn btn-accent"' + actionAttrs(p, app.slug) + '>' + label + '</a>' +
    '</div>';
  }

  // Step-by-step help, shown in a sheet on the store and inside the app itself
  function steps(d, title) {
    var t = U.escapeHTML(title || 'the app');
    if (d.os === 'ios') {
      if (d.browser !== 'safari' && d.browser !== 'chrome' && d.browser !== 'edge') {
        return { title: 'Open in Safari first', items: ['Tap <strong>&hellip;</strong> or the share button and choose <strong>Open in Safari</strong>.', 'In Safari, tap <span class="kbd-icon">' + ICON.share + '</span> <strong>Share</strong>.', 'Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.'] };
      }
      return { title: 'Add ' + t + ' to your Home Screen', items: ['Tap <span class="kbd-icon">' + ICON.share + '</span> <strong>Share</strong> ' + (d.ipad ? 'at the top of the screen' : 'at the bottom of the screen') + '.', 'Scroll and tap <strong>Add to Home Screen</strong> <span class="kbd-icon">' + ICON.plusSquare + '</span>.', 'Tap <strong>Add</strong>. ' + t + ' now opens from your Home Screen, full screen and offline.'] };
    }
    if (d.os === 'android') {
      if (d.browser === 'firefox') return { title: 'Install ' + t, items: ['Tap the <strong>&#8942;</strong> menu.', 'Tap <strong>Install</strong> (or <strong>Add to Home screen</strong>).', 'Confirm. The app icon appears on your home screen.'] };
      if (d.browser === 'samsung') return { title: 'Install ' + t, items: ['Tap the <strong>&#9776;</strong> menu at the bottom.', 'Tap <strong>Add page to</strong> &rarr; <strong>Home screen</strong>.', 'Confirm. The app icon appears on your home screen.'] };
      return { title: 'Install ' + t, items: ['Tap the <strong>&#8942;</strong> menu in the top corner.', 'Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong> &rarr; <strong>Install</strong>).', 'Confirm. ' + t + ' opens from your home screen like any other app.'] };
    }
    if (d.browser === 'firefox') {
      return { title: 'Use Chrome or Edge to install', items: ['Firefox on computers can&rsquo;t install web apps yet.', 'Open this page in <strong>Edge</strong> or <strong>Chrome</strong> and press Install, or', 'keep using ' + t + ' right here in Firefox. It still works offline after the first visit.'] };
    }
    if (d.browser === 'safari' && d.os === 'mac') {
      return { title: 'Add ' + t + ' to your Dock', items: ['In Safari, open the <strong>File</strong> menu.', 'Choose <strong>Add to Dock&hellip;</strong>', 'Click <strong>Add</strong>. It opens in its own window from the Dock.'] };
    }
    return { title: 'Install ' + t + ' on this ' + noun(d), items: ['Look for the <span class="kbd-icon">' + ICON.install + '</span> install icon at the right end of the address bar.', 'Or open the <strong>&#8942;</strong> menu and choose <strong>Install ' + t + '</strong> (Edge: <strong>Apps</strong> &rarr; <strong>Install</strong>).', 'Click <strong>Install</strong>. It gets its own window and ' + (d.os === 'windows' ? 'a Start menu shortcut' : 'an app shortcut') + '.'] };
  }

  root.VyomaInstall = {
    detect: detect,
    osName: osName,
    noun: noun,
    browserName: browserName,
    isPhone: isPhone,
    builds: builds,
    plan: plan,
    panel: panel,
    deviceRows: deviceRows,
    stickyBar: stickyBar,
    mainButton: mainButton,
    steps: steps,
    icons: ICON
  };
})(typeof window !== 'undefined' ? window : this);
