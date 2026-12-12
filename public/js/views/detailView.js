/**
 * Vyoma Pocket — App detail view, laid out like a store listing:
 * header, the install button for this device, screenshots, about, what's new,
 * ratings & reviews, every device, data safety, app info and more from the developer.
 */
window.DetailView = {
  renderNotFound: function () {
    return (
      '<div class="view"><section class="section"><div class="container narrow">' +
        '<div class="empty-note">' + window.VyomaArt.mascot('think', 'empty-art') +
          '<h1>We couldn&rsquo;t find that app</h1>' +
          '<p>It may have moved or been taken off the shelf.</p>' +
          '<p style="margin-top:8px;"><a href="/store" class="btn btn-primary">Browse the store</a></p>' +
        '</div>' +
      '</div></section></div>'
    );
  },

  render: function (slug) {
    var U = window.VyomaUtils;
    var I = U.icons;
    var V = window.VyomaInstall;
    var state = window.VyomaState.get();
    var app = (state.apps || []).find(function (a) { return a.slug === slug; });
    if (!app) return this.renderNotFound();

    var self = this;
    var d = state.device || V.detect('');
    var n = U.splitName(app.name);
    var esc = U.escapeHTML;
    var live = U.isLive(app);
    var isSaved = (state.savedSlugs || []).indexOf(app.slug) !== -1;
    var legal = app.legal || {};
    var reviews = app.reviews || [];
    var reviewCount = reviews.length || app.reviewCount || 0;
    var rating = reviewCount ? (app.rating || 0) : 0;
    var builds = V.builds(app);
    var shots = (app.screenshots && app.screenshots.length) ? app.screenshots : [];
    var feature = app.featureGraphic || (app.graphics && app.graphics.featureGraphic);
    var kind = window.StoreView ? window.StoreView.kindLabel(app) : 'App';
    var noun = kind === 'Software' ? 'software' : 'app';

    // ----- Header -----
    var flags = [kind, app.category || 'Productivity'];
    if (!app.containsAds) flags.push('No ads');
    flags.push('Free', 'Works offline');

    var head =
      '<nav aria-label="Breadcrumb"><ol class="breadcrumbs">' +
        '<li><a href="/">Home</a></li><li><a href="/store">Store</a></li><li aria-current="page">' + esc(n.title) + '</li>' +
      '</ol></nav>' +
      '<div class="listing-head">' +
        '<img class="app-icon app-icon--xl" src="' + U.safeUrl(app.icon, '/assets/images/logo.png') + '" alt="' + esc(n.title) + ' app icon" width="112" height="112">' +
        '<div style="min-width:0;">' +
          '<div class="listing-head__title-row">' +
            '<h1 class="detail-title">' + esc(n.title) + '</h1>' +
            '<span class="status-tag status-tag--' + (live ? 'available">Live' : 'coming-soon">Coming soon') + '</span>' +
          '</div>' +
          (n.subtitle ? '<p class="detail-subtitle">' + esc(n.subtitle) + '</p>' : '') +
          '<p class="listing-dev"><a href="/store">' + esc(app.developer || 'Vyoma Group') + '</a>' + I.check(14) + '<span>Verified developer</span></p>' +
        '</div>' +
      '</div>' +
      '<ul class="listing-flags" aria-label="Highlights">' + flags.map(function (h) { return '<li class="chip">' + esc(h) + '</li>'; }).join('') + '</ul>';

    var notice = live ? '' :
      '<div class="dev-notice"><strong>Still on the workbench</strong><p>This ' + noun + ' isn&rsquo;t finished yet. It will move to the main shelf once it&rsquo;s ready.</p></div>';

    // ----- Stats strip -----
    var stats =
      '<div class="stat-strip">' +
        '<a href="#ratings" class="stat-strip__cell"><span class="stat-strip__num" id="detail-rating-num">' + (reviewCount ? rating.toFixed(1) + ' ' + I.star(16) : 'New') + '</span><span class="stat-strip__label" id="detail-rating-label">' + (reviewCount ? U.plural(reviewCount, 'review') : 'No reviews yet') + '</span></a>' +
        '<div class="stat-strip__cell"><span class="stat-strip__num" data-live-installs-num="' + esc(app.slug) + '">' + (app.downloadCount || 0).toLocaleString('en-IN') + '</span><span class="stat-strip__label">Installs</span></div>' +
        '<div class="stat-strip__cell"><span class="stat-strip__num stat-strip__badge">' + esc((app.contentRating || 'Everyone').replace(/^Everyone\s*\((\d+\+)\)$/, '$1')) + '</span><span class="stat-strip__label">Rated for everyone</span></div>' +
        (app.size ? '<div class="stat-strip__cell"><span class="stat-strip__num">' + esc(app.size) + '</span><span class="stat-strip__label">Size</span></div>' : '') +
        '<div class="stat-strip__cell"><span class="stat-strip__num">v' + esc(app.version || '1.0.0') + '</span><span class="stat-strip__label">Version</span></div>' +
      '</div>';

    // ----- Install panel (picks the right build for this device) -----
    var install =
      '<div data-install-slot>' + V.panel(app, d) + '</div>' +
      '<div class="install-panel__row" style="margin-top:12px; gap:8px;">' +
        '<button type="button" class="icon-btn icon-btn--sm' + (isSaved ? ' is-active' : '') + '" id="bookmark-btn" data-slug="' + esc(app.slug) + '" aria-pressed="' + isSaved + '" aria-label="' + (isSaved ? 'Remove from saved apps' : 'Save this app') + '">' + I.heart(18) + '</button>' +
        '<button type="button" class="icon-btn icon-btn--sm" id="share-btn" aria-label="Share this app">' + I.share(18) + '</button>' +
        '<span class="muted" style="font-size:13px; margin-left:4px;">Save or share</span>' +
      '</div>';

    // ----- Screenshots -----
    var gallery = '';
    var frames = shots.length ? shots : (feature ? [feature] : []);
    if (frames.length) {
      var wide = !shots.length;
      gallery =
        '<section class="shots" aria-label="Screenshots">' +
          '<div class="carousel" data-carousel>' +
            (frames.length > 2 ? '<button type="button" class="carousel__btn carousel__btn--prev" data-carousel-prev aria-label="Previous screenshots">' + I.arrowLeft() + '</button>' : '') +
            '<div class="carousel__track">' +
              frames.map(function (src, i) {
                return '<button type="button" class="screen-frame' + (wide ? ' screen-frame--wide' : '') + '" data-screenshot-index="' + i + '" aria-label="Open screenshot ' + (i + 1) + ' of ' + frames.length + '">' +
                  '<img src="' + U.safeUrl(src, '') + '" alt="' + esc(n.title) + ' screenshot ' + (i + 1) + '" width="600" height="1066" loading="' + (i < 2 ? 'eager' : 'lazy') + '" decoding="async">' +
                '</button>';
              }).join('') +
            '</div>' +
            (frames.length > 2 ? '<button type="button" class="carousel__btn carousel__btn--next" data-carousel-next aria-label="Next screenshots">' + I.arrowRight() + '</button>' : '') +
          '</div>' +
        '</section>';
    }

    // ----- About / What's new -----
    var tags = (Array.isArray(app.tags) ? app.tags : []).filter(Boolean);
    var changes = String(U.decodeEntities(app.changelog || '')).split(/\n+/).map(function (l) { return l.replace(/^[\s•\-*]+/, '').trim(); }).filter(Boolean);
    var desc = U.decodeEntities(app.description || app.shortDescription || '');

    var about =
      '<section class="block" aria-labelledby="about-title">' +
        '<h2 id="about-title" class="block-title">About this ' + noun + '</h2>' +
        (app.shortDescription && app.shortDescription !== app.description ? '<p class="about-lede">' + esc(app.shortDescription) + '</p>' : '') +
        '<div class="clamp' + (desc.length > 260 ? '' : ' is-open') + '"><p class="prose">' + esc(desc) + '</p></div>' +
        (desc.length > 260 ? '<button type="button" class="link-btn" data-clamp-toggle aria-expanded="false">Read more</button>' : '') +
        (tags.length ? '<ul class="tags" aria-label="Tags">' + tags.map(function (t) { return '<li class="tag">' + esc(t) + '</li>'; }).join('') + '</ul>' : '') +
      '</section>';

    var changelog = changes.length ?
      '<section class="block changelog" aria-labelledby="whatsnew-title">' +
        '<div class="changelog__head"><h2 id="whatsnew-title">What&rsquo;s new in ' + esc(app.version || '') + '</h2>' + (app.updatedAt ? '<span class="hand">' + U.formatDate(app.updatedAt) + '</span>' : '') + '</div>' +
        '<ul>' + changes.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' +
      '</section>' : '';

    var devices =
      '<section class="block" id="devices" aria-labelledby="devices-title">' +
        '<h2 id="devices-title" class="block-title">Get it on every device</h2>' +
        '<p class="side-card__lede" style="margin-top:-6px;">Each device gets the version made for it. Phone builds stay on phones, computer builds stay on computers.</p>' +
        '<div data-devices-slot>' + V.deviceRows(app, d) + '</div>' +
      '</section>';

    // ----- Ratings & reviews -----
    var bars = [5, 4, 3, 2, 1].map(function (v) {
      var c = reviews.filter(function (r) { return Number(r.rating) === v; }).length;
      var pct = reviews.length ? Math.round(c / reviews.length * 100) : 0;
      return '<div class="rating-bar"><span>' + v + '</span><span class="rating-bar__track"><span class="rating-bar__fill" style="width:' + pct + '%;"></span></span><span>' + c + '</span></div>';
    }).join('');
    var stars = Math.round(rating) || 0;

    var reviewsHtml =
      '<section class="block" id="ratings" aria-labelledby="reviews-title">' +
        '<div class="reviews-head"><h2 id="reviews-title" class="block-title" style="margin:0;">Ratings &amp; reviews</h2><span class="hand" style="font-size:20px;">from real people</span></div>' +
        '<div class="rating-summary">' +
          '<div class="rating-big"><div class="rating-big__num">' + (reviewCount ? rating.toFixed(1) : '&ndash;') + '</div><div class="rating-big__stars" aria-hidden="true">' + '&#9733;'.repeat(stars) + '<span style="color:var(--line-2);">' + '&#9733;'.repeat(5 - stars) + '</span></div><div class="rating-big__count">' + (reviewCount ? U.plural(reviewCount, 'review') : 'No reviews yet') + '</div></div>' +
          '<div class="rating-bars" aria-label="Rating breakdown">' + bars + '</div>' +
        '</div>' +
        '<div class="reviews-list" id="detail-reviews-list">' + (reviews.map(function (r) { return self.reviewCard(r); }).join('') || '<p class="review-empty" id="detail-reviews-empty">No reviews yet. Be the first to share how it went.</p>') + '</div>' +
        '<form class="review-form" id="submit-review-form" data-slug="' + esc(app.slug) + '">' +
          '<h3>Rate this ' + noun + '</h3>' +
          '<p class="review-form__hint">Tell others what you think. Reviews are public.</p>' +
          '<fieldset class="star-fieldset"><legend class="sr-only">Your rating</legend>' +
            '<div class="star-picker">' +
              [5, 4, 3, 2, 1].map(function (v) {
                return '<input type="radio" id="rate-' + v + '" name="rating" value="' + v + '"' + (v === 5 ? ' checked' : '') + '><label for="rate-' + v + '" title="' + v + ' star' + (v > 1 ? 's' : '') + '">&#9733;<span class="sr-only">' + v + ' star' + (v > 1 ? 's' : '') + '</span></label>';
              }).join('') +
            '</div>' +
          '</fieldset>' +
          '<label class="form-field"><span class="form-field__label">Your name</span><input class="review-input" type="text" name="author" maxlength="60" autocomplete="name" required></label>' +
          '<label class="form-field"><span class="form-field__label">Your review</span><textarea class="review-input" name="comment" rows="3" minlength="3" maxlength="1000" placeholder="What did you like, or what should we fix?" required></textarea></label>' +
          '<button type="submit" class="btn btn-primary">Post review</button>' +
        '</form>' +
      '</section>';

    // ----- Side -----
    var safety =
      '<section class="block" aria-labelledby="safety-title">' +
        '<h2 id="safety-title" class="block-title">Data safety</h2>' +
        '<p class="side-card__lede">Here&rsquo;s how your data is handled, in short.</p>' +
        '<ul class="check-list">' +
          '<li>' + I.shield() + '<span><strong>No data shared</strong> with third parties</span></li>' +
          '<li>' + I.lock() + '<span><strong>No data collected</strong>. Your work stays on your device</span></li>' +
          '<li>' + I.noAds() + '<span>' + (app.containsAds ? 'Contains ads' : '<strong>No ads</strong>, no tracking SDKs') + '</span></li>' +
          '<li>' + I.wifi() + '<span>Keeps working <strong>offline</strong></span></li>' +
        '</ul>' +
      '</section>';

    var worksOn = ['Android', 'iPhone & iPad', 'Windows', 'Mac', 'Linux'].join(', ');
    var info = [
      ['Version', 'v' + esc(app.version || '1.0.0')],
      ['Updated', app.updatedAt ? U.formatDate(app.updatedAt) : '&ndash;'],
      ['Released', app.createdAt ? U.formatDate(app.createdAt) : '&ndash;'],
      ['Installs', (app.downloadCount || 0).toLocaleString('en-IN') + '+'],
      app.size ? ['Size', esc(app.size)] : null,
      ['Works on', live && builds.web ? worksOn : 'Coming soon'],
      ['Content rating', esc(app.contentRating || 'Everyone')],
      ['Price', 'Free'],
      ['Offered by', esc(app.developer || 'Vyoma Group')]
    ].filter(Boolean);

    var appInfo =
      '<section class="block" aria-labelledby="info-title">' +
        '<h2 id="info-title" class="block-title">App info</h2>' +
        '<dl class="info-table">' + info.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>' +
      '</section>';

    var developer =
      '<section class="block" aria-labelledby="dev-title">' +
        '<h2 id="dev-title" class="block-title">Developer contact</h2>' +
        '<ul class="link-list">' +
          '<li><a href="mailto:' + esc(legal.supportEmail || 'support@vyomagroup.online') + '">' + esc(legal.supportEmail || 'support@vyomagroup.online') + '</a></li>' +
          (legal.supportUrl ? '<li><a href="' + U.safeUrl(legal.supportUrl) + '" target="_blank" rel="noopener">Support website ' + I.external() + '</a></li>' : '') +
          (legal.privacyPolicyUrl ? '<li><a href="' + U.safeUrl(legal.privacyPolicyUrl) + '" target="_blank" rel="noopener">Privacy policy ' + I.external() + '</a></li>' : '') +
          (legal.termsOfServiceUrl ? '<li><a href="' + U.safeUrl(legal.termsOfServiceUrl) + '" target="_blank" rel="noopener">Terms of service ' + I.external() + '</a></li>' : '') +
          (legal.githubUrl ? '<li><a href="' + U.safeUrl(legal.githubUrl) + '" target="_blank" rel="noopener">Source code ' + I.external() + '</a></li>' : '') +
        '</ul>' +
        '<p class="side-card__foot"><a href="/report-issue?app=' + encodeURIComponent(n.title) + '">Found a bug? Report an issue</a></p>' +
      '</section>';

    var others = (state.apps || []).filter(function (a) { return a.slug !== app.slug; });
    var bench = (window.VyomaContent ? window.VyomaContent.workbench : []).filter(function (w) {
      return !others.some(function (a) { return U.splitName(a.name).title.toLowerCase() === w.name.toLowerCase(); }) && w.name.toLowerCase() !== n.title.toLowerCase();
    });
    var more = (others.length || bench.length) ?
      '<section class="more-shelf" aria-labelledby="more-title">' +
        '<div class="section-head__row" style="margin-bottom:14px;"><h2 id="more-title" class="block-title" style="margin:0;">More from ' + esc(app.developer || 'Vyoma Group') + '</h2><a href="/store" class="ulink">See all</a></div>' +
        '<div class="mini-shelf">' +
          others.map(function (a) {
            return '<a href="/store/' + esc(a.slug) + '" class="mini-app">' +
              '<img class="app-icon" src="' + U.safeUrl(a.icon, '/assets/images/logo.png') + '" alt="" width="60" height="60" loading="lazy">' +
              '<span class="mini-app__name">' + esc(U.splitName(a.name).title) + '</span>' +
              '<span class="mini-app__meta">' + (U.isLive(a) ? (a.reviewCount ? '&#9733; ' + (a.rating || 0).toFixed(1) : 'New') : 'Coming soon') + '</span>' +
            '</a>';
          }).join('') +
          bench.map(function (w) {
            return '<div class="mini-app mini-app--soon">' +
              '<span class="app-icon app-icon--ghost" style="width:60px;height:60px;" aria-hidden="true">' + esc(w.name.charAt(0)) + '</span>' +
              '<span class="mini-app__name">' + esc(w.name) + '</span>' +
              '<span class="mini-app__meta">Coming soon</span>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</section>' : '';

    return (
      '<div class="view view--detail" data-app-slug="' + esc(app.slug) + '"><section class="section" style="padding-top:22px;"><div class="container">' +
        head + notice + stats +
        '<div class="detail-cols">' +
          '<div class="detail-main">' + install + gallery + about + devices + changelog + reviewsHtml + '</div>' +
          '<aside class="detail-side">' + safety + appInfo + developer + '</aside>' +
        '</div>' +
        more +
      '</div></section>' +
      '<div data-sticky-slot>' + V.stickyBar(app, d) + '</div>' +
      '</div>'
    );
  },

  reviewCard: function (r) {
    var U = window.VyomaUtils;
    var name = U.decodeEntities(r.author || 'Anonymous');
    var initials = name.split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2) || '?';
    var stars = Math.max(1, Math.min(5, Number(r.rating) || 5));
    return (
      '<article class="review-card" data-review-id="' + U.escapeHTML(r.id || '') + '">' +
        '<div class="review-card__header">' +
          '<span class="review-card__avatar" aria-hidden="true">' + U.escapeHTML(initials) + '</span>' +
          '<div><div class="review-card__author">' + U.escapeHTML(name) + '</div>' +
          '<div class="review-card__date"><span class="star" aria-label="' + stars + ' out of 5 stars">' + '&#9733;'.repeat(stars) + '</span> &middot; ' + U.formatDate(r.date) + '</div></div>' +
        '</div>' +
        '<p class="review-card__comment">' + U.escapeHTML(r.comment) + '</p>' +
      '</article>'
    );
  }
};
