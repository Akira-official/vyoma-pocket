/**
 * Vyoma Pocket — Home view
 */
window.VyomaContent = {
  // Apps in the repo that are not released yet. Shown honestly as "coming soon", never linked.
  workbench: [
    { name: 'FocusPomo', desc: 'Pomodoro timer with ambient soundscapes for deep work.', category: 'Productivity', kind: 'app' },
    { name: 'MarkdownPad', desc: 'Distraction-free Markdown editor with live preview.', category: 'Productivity', kind: 'software' },
    { name: 'PixelTiny', desc: 'Compress and convert images right in your browser.', category: 'Utility', kind: 'web' },
    { name: 'QR Pocket', desc: 'Make and scan QR codes, fully offline.', category: 'Utility', kind: 'app' },
    { name: 'Splitly', desc: 'Split group expenses and settle up in fewer payments.', category: 'Finance', kind: 'app' },
    { name: 'UnitSnap', desc: 'Instant unit, dimension and engineering converter.', category: 'Utility', kind: 'web' }
  ],
  faqs: [
    { q: 'Are Vyoma Pocket apps free?', a: 'Yes. Every app on the shelf is free to use, with no ads and no sign-up.' },
    { q: 'How do I install an app on my phone or computer?', a: 'Open the app’s page and press the install button. The site detects your device and shows the right option: on Android and iPhone the app is added to your home screen, on Windows, Mac and Linux it installs into its own window from Chrome or Edge. No app store account is needed.' },
    { q: 'Do the apps work offline?', a: 'Yes. After the first visit the apps keep working without an internet connection, and your work is saved on your own device.' },
    { q: 'Is my data private?', a: 'Your invoices and notes never leave your device. We do not use tracking SDKs, analytics cookies or ad networks inside the apps.' },
    { q: 'Why don’t I see the Android download on my computer?', a: 'Each device only gets the version made for it, so nobody ends up with a phone file on a PC. On a computer you can scan a QR code to open the app page on your phone instead.' }
  ]
};

window.HomeView = {
  render: function () {
    var U = window.VyomaUtils;
    var I = U.icons;
    var A = window.VyomaArt;
    var V = window.VyomaInstall;
    var state = window.VyomaState.get();
    var d = state.device || V.detect('');
    var apps = state.apps || [];
    var live = apps.filter(U.isLive);
    var soonDb = apps.filter(function (a) { return !U.isLive(a); });
    var featured = live.find(function (a) { return a.featured; }) || live.find(function (a) { return a.slug === 'invoicely'; }) || live[0];
    var fname = featured ? U.splitName(featured.name) : null;
    var plan = featured ? V.plan(featured, d) : null;

    var heroCta = featured && plan && plan.kind !== 'none'
      ? '<a href="/store/' + U.escapeHTML(featured.slug) + '" class="btn btn-accent btn-lg" data-device-cta>' + plan.icon +
          '<span data-device-cta-label>Get ' + U.escapeHTML(fname.title) + (d.os === 'other' ? '' : ' for ' + V.osName(d)) + '</span></a>'
      : '';

    var hero =
      '<section class="hero"><div class="container"><div class="hero__grid">' +
        '<div>' +
          '<span class="eyebrow">Vyoma Group &middot; small apps shelf</span>' +
          '<h1 class="hero__title">Small apps.<br><em>Big impact.' + A.underline() + '</em></h1>' +
          '<p class="hero__sub">Free, focused tools that each solve one everyday problem, starting with a GST invoice generator. No ads, no sign-up, and they keep working when the Wi&#8209;Fi doesn&rsquo;t.</p>' +
          '<div class="hero__ctas">' +
            heroCta +
            '<a href="/store" class="btn btn-secondary btn-lg">Browse the store ' + I.arrowRight(17) + '</a>' +
          '</div>' +
          (featured ? '<p class="hero__device-note" data-device-note>' + V.icons.shield + '<span>' + this.deviceNote(d) + '</span></p>' : '') +
          '<div class="hero__facts">' +
            '<div class="hero__fact"><strong>' + U.plural(live.length, 'app') + '</strong><span>live today</span></div>' +
            '<div class="hero__fact"><strong>0 ads</strong><span>not now, not ever</span></div>' +
            '<div class="hero__fact"><strong>Offline</strong><span>your data stays put</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="mascot-card dots" id="mascot-stage" role="button" tabindex="0" aria-label="Say hi to Pocket, the Vyoma red panda">' +
          '<span class="tape"></span>' +
          '<p class="mascot-card__note" id="mascot-speech" aria-live="polite">psst &mdash; Invoicely is free, and it works offline!</p>' +
          A.sun('mascot-card__sun') +
          '<img class="mascot-card__img" id="mascot-img" src="/assets/images/mascot/mascot-hero.webp" alt="Pocket, the Vyoma red panda, waving hello" width="515" height="619" fetchpriority="high">' +
          '<span class="mascot-card__tag mascot-card__tag--1">' + I.bolt() + 'Opens instantly</span>' +
          '<span class="mascot-card__tag mascot-card__tag--2">' + I.lock() + 'No tracking</span>' +
        '</div>' +
      '</div></div></section>';

    var featuredHtml = '';
    if (featured) {
      var webUrl = V.builds(featured).web;
      featuredHtml =
        '<section class="section section--tight" aria-labelledby="featured-title"><div class="container">' +
          '<div class="section-head section-head__row">' +
            '<div><span class="eyebrow">editor&rsquo;s pick</span><h2 class="section-title" id="featured-title" style="margin-top:10px;">Fresh on the <em>shelf</em></h2></div>' +
            '<a href="/store" class="ulink">See all apps ' + I.arrowRight(15) + '</a>' +
          '</div>' +
          '<article class="feature card reveal">' +
            '<a href="/store/' + U.escapeHTML(featured.slug) + '" class="feature__media" aria-label="' + U.escapeHTML(fname.title) + ' details">' +
              '<img src="' + U.safeUrl(featured.featureGraphic || (featured.graphics && featured.graphics.featureGraphic), '/assets/images/invoicely-feature.jpg') + '" alt="' + U.escapeHTML(fname.title) + ' preview" width="1200" height="670" loading="lazy">' +
            '</a>' +
            '<div class="feature__body">' +
              '<div class="app-ident">' +
                '<img class="app-icon app-icon--lg" src="' + U.safeUrl(featured.icon, '/assets/images/logo.png') + '" alt="" width="72" height="72" loading="lazy">' +
                '<div><h3 class="app-ident__name">' + U.escapeHTML(fname.title) + '</h3>' +
                '<div class="app-ident__sub">' + I.check() + U.escapeHTML(featured.developer || 'Vyoma Group') + ' &middot; ' + U.escapeHTML(featured.category || 'Productivity') + '</div></div>' +
              '</div>' +
              '<p class="prose" style="white-space:normal;">' + U.escapeHTML(featured.shortDescription || featured.description || '') + '</p>' +
              '<div class="chip-row">' +
                (featured.reviewCount ? '<span class="chip chip--ember">' + I.star(13) + (featured.rating || 0).toFixed(1) + ' &middot; ' + U.plural(featured.reviewCount, 'review') + '</span>' : '<span class="chip chip--ember">New release</span>') +
                '<span class="chip" data-live-installs="' + U.escapeHTML(featured.slug) + '">' + U.plural(featured.downloadCount || 0, 'install') + '</span>' +
                '<span class="chip chip--green">Works offline</span>' +
                '<span class="chip">v' + U.escapeHTML(featured.version || '1.0.0') + '</span>' +
              '</div>' +
              '<div class="action-row">' +
                '<a href="/store/' + U.escapeHTML(featured.slug) + '" class="btn btn-primary">Get it free ' + I.arrowRight(16) + '</a>' +
                (webUrl ? '<a href="' + webUrl + '" class="btn btn-secondary" target="_blank" rel="noopener" data-launch="' + U.escapeHTML(featured.slug) + '">' + I.globe(17) + 'Try in browser</a>' : '') +
              '</div>' +
            '</div>' +
          '</article>' +
        '</div></section>';
    }

    var getBand = featured ?
      '<section class="section section--tight" aria-labelledby="devices-band-title"><div class="container">' +
        '<div class="get-band reveal">' +
          '<div>' +
            '<span class="eyebrow">one app, every device</span>' +
            '<h2 class="get-band__title" id="devices-band-title">It knows you&rsquo;re on <em data-device-name>' + (d.os === 'other' ? 'a browser' : V.osName(d)) + '</em>.</h2>' +
            '<p class="get-band__text">Pocket shows only the version made for your device. Phones get a home-screen app, computers get their own window. No wrong files, no app store account, nothing to update by hand.</p>' +
            '<ol class="get-band__steps">' +
              '<li>Open any app page.</li>' +
              '<li>Press the orange button. It already matches your ' + V.noun(d) + '.</li>' +
              '<li>Use it offline from your ' + (d.mobile ? 'home screen' : 'desktop') + ', like any other app.</li>' +
            '</ol>' +
            '<div class="get-band__actions">' +
              '<a href="/store/' + U.escapeHTML(featured.slug) + '" class="btn btn-accent">Install ' + U.escapeHTML(fname.title) + '</a>' +
              '<a href="/store" class="btn btn-secondary">See every app</a>' +
            '</div>' +
          '</div>' +
          A.devices('get-band__art') +
        '</div>' +
      '</div></section>' : '';

    var rows = live.map(function (app) {
      var n = U.splitName(app.name);
      return (
        '<a href="/store/' + U.escapeHTML(app.slug) + '" class="shelf-row">' +
          '<img class="app-icon app-icon--md" src="' + U.safeUrl(app.icon, '/assets/images/logo.png') + '" alt="" width="56" height="56" loading="lazy">' +
          '<span style="min-width:0;">' +
            '<span class="shelf-row__name">' + U.escapeHTML(n.title) + ' <span class="status-tag status-tag--available">Live</span></span>' +
            '<span class="shelf-row__desc">' + U.escapeHTML(app.shortDescription || n.subtitle || '') + '</span>' +
          '</span>' +
          '<span class="shelf-row__end"><span class="shelf-row__stats">' + (app.reviewCount ? '<span>&#9733; ' + (app.rating || 0).toFixed(1) + '</span>' : '') + '<span data-live-installs="' + U.escapeHTML(app.slug) + '">' + U.plural(app.downloadCount || 0, 'install') + '</span></span>' +
          '<span class="round-arrow">' + I.arrowRight(16) + '</span></span>' +
        '</a>'
      );
    }).join('');

    var soonList = soonDb.map(function (a) { return { name: U.splitName(a.name).title, desc: a.shortDescription || '' }; });
    var known = soonList.map(function (s) { return s.name.toLowerCase(); });
    window.VyomaContent.workbench.forEach(function (w) { if (known.indexOf(w.name.toLowerCase()) === -1) soonList.push(w); });

    var soonRows = soonList.map(function (w) {
      return (
        '<div class="shelf-row shelf-row--soon">' +
          '<span class="app-icon app-icon--md app-icon--ghost" aria-hidden="true">' + U.escapeHTML(w.name.charAt(0)) + '</span>' +
          '<span style="min-width:0;"><span class="shelf-row__name">' + U.escapeHTML(w.name) + '</span><span class="shelf-row__desc">' + U.escapeHTML(w.desc) + '</span></span>' +
          '<span class="status-tag status-tag--coming-soon">Soon</span>' +
        '</div>'
      );
    }).join('');

    var shelf =
      '<section class="section" aria-labelledby="shelf-title"><div class="container">' +
        '<div class="section-head"><span class="eyebrow">the ledger</span><h2 class="section-title" id="shelf-title">What&rsquo;s live, <em>what&rsquo;s next</em></h2><p class="section-sub">Released apps on top. Everything underneath is still on the workbench.</p></div>' +
        '<div class="shelf reveal">' +
          (rows || '<div class="shelf-note">first release coming soon</div>') +
          (soonRows ? '<div class="shelf-note">on the workbench</div>' + soonRows : '') +
        '</div>' +
      '</div></section>';

    var rules =
      '<section class="section section--tight" aria-labelledby="rules-title"><div class="container">' +
        '<div class="section-head section-head--center"><span class="eyebrow">house rules</span><h2 class="section-title" id="rules-title">Three promises, <em>every app</em></h2></div>' +
        '<div class="promise-grid">' +
          '<div class="promise reveal">' + A.pencil('promise__art') + '<div class="promise__no">No. 1</div><h3>Does one thing</h3><p>Each app solves a single problem completely, so it opens fast and never gets in your way.</p></div>' +
          '<div class="promise reveal">' + A.lock('promise__art') + '<div class="promise__no">No. 2</div><h3>Nothing phones home</h3><p>No tracking SDKs, no ads, no telemetry. What you type stays on your device.</p></div>' +
          '<div class="promise reveal">' + A.offline('promise__art') + '<div class="promise__no">No. 3</div><h3>Works anywhere</h3><p>Phone, tablet or computer, online or off. Install it in seconds from your browser.</p></div>' +
        '</div>' +
      '</div></section>';

    var faqs =
      '<section class="section" aria-labelledby="faq-title"><div class="container narrow">' +
        '<div class="section-head section-head--center"><span class="eyebrow">good questions</span><h2 class="section-title" id="faq-title">Questions, <em>answered</em></h2></div>' +
        '<div class="faq">' +
          window.VyomaContent.faqs.map(function (f, i) {
            return '<details class="faq__item"' + (i === 0 ? ' open' : '') + '><summary>' + U.escapeHTML(f.q) + '</summary><p>' + U.escapeHTML(f.a) + '</p></details>';
          }).join('') +
        '</div>' +
      '</div></section>';

    var words = ['No ads', 'No trackers', 'Offline first', 'Free GST invoices', 'Made in India', 'One job, done well'];
    var group = words.map(function (w) { return '<span>' + w + '</span><span class="marquee__dot" aria-hidden="true">&#10022;</span>'; }).join('');
    var ticker = '<div class="marquee" aria-hidden="true"><div class="marquee__track"><div class="marquee__group">' + group + '</div><div class="marquee__group">' + group + '</div></div></div>';

    return '<div class="view view--home">' + hero + featuredHtml + getBand + shelf + rules + faqs + ticker + '</div>';
  },

  deviceNote: function (d) {
    var V = window.VyomaInstall;
    if (d.os === 'android') return 'On Android: installs to your home screen, no Play Store needed.';
    if (d.os === 'ios') return 'On ' + V.osName(d) + ': add it to your Home Screen from Safari in two taps.';
    if (d.os === 'windows') return 'On Windows: installs from Edge or Chrome with a Start menu shortcut.';
    if (d.os === 'mac') return 'On Mac: installs into its own window from Chrome, Edge or Safari.';
    if (d.os === 'linux' || d.os === 'chromeos') return 'On ' + V.osName(d) + ': installs into its own window from Chrome.';
    return 'Runs in any modern browser, on phones and computers.';
  }
};
