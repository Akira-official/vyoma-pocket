/**
 * Vyoma Pocket — Store view: kind tabs (Apps / Software / Web tools), featured tiles,
 * top charts, category chips, then the full shelf.
 * The page shell renders once; only #store-results re-renders while filtering,
 * so the search box never loses focus mid-typing.
 */
window.StoreView = {
  categories: ['all', 'Productivity', 'Utility', 'Finance', 'Health', 'Education', 'Saved'],
  kinds: [
    { key: 'all', label: 'Everything' },
    { key: 'app', label: 'Apps' },
    { key: 'software', label: 'Software' },
    { key: 'web', label: 'Web tools' }
  ],

  kindOf: function (app) {
    var k = (app && (app.kind || app.type) || '').toLowerCase();
    if (k === 'software' || k === 'desktop') return 'software';
    if (k === 'web' || k === 'website' || k === 'web-tool') return 'web';
    return 'app';
  },

  kindLabel: function (app) {
    return { app: 'App', software: 'Software', web: 'Web tool' }[this.kindOf(app)];
  },

  render: function () {
    var U = window.VyomaUtils;
    var state = window.VyomaState.get();
    return (
      '<div class="view view--store"><section class="section" style="padding-top:28px;"><div class="container">' +
        '<div class="store-head">' +
          '<div><span class="eyebrow">the whole shelf</span><h1>The <em class="accent">store</em></h1><p class="store-head__sub">Free apps, software and web tools by Vyoma Group. No ads, no sign-up.</p></div>' +
          '<label class="search-bar" for="store-search-input">' +
            '<span class="search-bar__icon">' + U.icons.search() + '</span>' +
            '<span class="sr-only">Search apps</span>' +
            '<input type="search" id="store-search-input" placeholder="Search apps, software, tools&hellip;" value="' + U.escapeHTML(state.searchQuery || '') + '" autocomplete="off" enterkeyhint="search">' +
            '<button type="button" class="search-bar__clear" id="store-search-clear" aria-label="Clear search"' + (state.searchQuery ? '' : ' hidden') + '>&times;</button>' +
            '<kbd class="search-bar__hotkey" aria-hidden="true">/</kbd>' +
          '</label>' +
        '</div>' +
        '<div class="kind-tabs" role="group" aria-label="What are you looking for?" id="store-kinds">' + this.renderKinds() + '</div>' +
        '<div class="store-tools">' +
          '<div class="category-filter" role="group" aria-label="Filter by category" id="store-pills">' + this.renderPills() + '</div>' +
          '<label><span class="sr-only">Sort apps</span><select class="sort-select" id="store-sort-select">' +
            [['trending', 'Trending'], ['rating', 'Top rated'], ['downloads', 'Most installed'], ['newest', 'Newest']].map(function (o) {
              return '<option value="' + o[0] + '"' + (state.sortBy === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('') +
          '</select></label>' +
        '</div>' +
        '<div id="store-results" aria-live="polite">' + this.renderResults() + '</div>' +
      '</div></section></div>'
    );
  },

  allEntries: function () {
    var U = window.VyomaUtils;
    var self = this;
    var state = window.VyomaState.get();
    var apps = state.apps || [];
    var known = apps.map(function (a) { return U.splitName(a.name).title.toLowerCase(); });
    var bench = (window.VyomaContent ? window.VyomaContent.workbench : []).filter(function (w) {
      return known.indexOf(w.name.toLowerCase()) === -1;
    }).map(function (w) {
      return { bench: true, name: w.name, shortDescription: w.desc, category: w.category, kind: w.kind || 'app', status: 'coming-soon' };
    });
    return { apps: apps, bench: bench, kindOf: function (a) { return self.kindOf(a); } };
  },

  renderKinds: function () {
    var self = this;
    var state = window.VyomaState.get();
    var all = this.allEntries();
    var active = state.selectedKind || 'all';
    return this.kinds.map(function (k) {
      var count = all.apps.concat(all.bench).filter(function (a) { return k.key === 'all' || self.kindOf(a) === k.key; }).length;
      var on = active === k.key;
      return '<button type="button" class="kind-tab' + (on ? ' is-active' : '') + '" data-kind="' + k.key + '" aria-pressed="' + on + '">' + k.label + ' <span class="kind-tab__count">' + count + '</span></button>';
    }).join('');
  },

  renderPills: function () {
    var state = window.VyomaState.get();
    var self = this;
    var U = window.VyomaUtils;
    var all = this.allEntries();
    var kind = state.selectedKind || 'all';
    var pool = all.apps.concat(all.bench).filter(function (a) { return kind === 'all' || self.kindOf(a) === kind; });
    return this.categories.map(function (cat) {
      var count;
      if (cat === 'all') count = pool.length;
      else if (cat === 'Saved') count = (state.savedSlugs || []).length;
      else count = pool.filter(function (a) { return (a.category || '').toLowerCase() === cat.toLowerCase(); }).length;
      if (cat !== 'all' && cat !== 'Saved' && count === 0) return '';
      var active = (state.selectedCategory || 'all').toLowerCase() === cat.toLowerCase();
      return '<button type="button" class="cat-pill' + (active ? ' is-active' : '') + '" data-cat="' + cat + '" aria-pressed="' + active + '">' +
        (cat === 'all' ? 'All categories' : (cat === 'Saved' ? '&#9825; Saved' : U.escapeHTML(cat))) + ' <span class="cat-pill__count">' + count + '</span></button>';
    }).join('');
  },

  getButton: function (app) {
    var U = window.VyomaUtils;
    if (!U.isLive(app)) return '<span class="get-btn get-btn--soon">Soon</span>';
    return '<span class="get-btn">Get</span>';
  },

  card: function (app) {
    var U = window.VyomaUtils;
    var state = window.VyomaState.get();
    var live = !app.bench && U.isLive(app);
    var n = U.splitName(app.name);
    var saved = !app.bench && (state.savedSlugs || []).indexOf(app.slug) !== -1;
    var tag = app.bench ? 'div' : 'a';
    var href = app.bench ? '' : ' href="/store/' + U.escapeHTML(app.slug) + '"';
    var icon = app.bench || !app.icon
      ? '<span class="app-icon app-icon--md app-icon--ghost" aria-hidden="true">' + U.escapeHTML(n.title.charAt(0)) + '</span>'
      : '<img class="app-icon app-icon--md" src="' + U.safeUrl(app.icon, '/assets/images/logo.png') + '" alt="" width="56" height="56" loading="lazy">';
    var meta = app.bench ? 'On the workbench' :
      (app.reviewCount ? '&#9733; ' + (app.rating || 0).toFixed(1) + ' &middot; ' : '') + U.plural(app.downloadCount || 0, 'install');
    return (
      '<' + tag + href + ' class="app-card' + (live ? '' : ' app-card--soon') + '">' +
        '<span class="app-card__top">' + icon +
          '<span class="app-card__badges"><span class="kind-badge">' + this.kindLabel(app) + '</span>' + (live ? '' : '<span class="status-tag status-tag--coming-soon">Soon</span>') + '</span>' +
        '</span>' +
        '<span class="app-card__name">' + U.escapeHTML(n.title) + '</span>' +
        '<span class="app-card__desc">' + U.escapeHTML(app.shortDescription || n.subtitle || '') + '</span>' +
        '<span class="app-card__foot">' +
          '<span>' + U.escapeHTML(app.category || 'Utility') + ' &middot; ' + meta + (saved ? ' &middot; <span class="app-card__saved">saved</span>' : '') + '</span>' +
          (live ? this.getButton(app) : '') +
        '</span>' +
      '</' + tag + '>'
    );
  },

  renderResults: function () {
    var U = window.VyomaUtils;
    var self = this;
    var state = window.VyomaState.get();
    var q = (state.searchQuery || '').trim().toLowerCase();
    var cat = state.selectedCategory || 'all';
    var kind = state.selectedKind || 'all';
    var browsing = !q && cat === 'all';

    var apps = window.VyomaState.getFilteredApps().filter(function (a) { return kind === 'all' || self.kindOf(a) === kind; });
    var bench = this.allEntries().bench.filter(function (w) {
      if (cat === 'Saved' || cat === 'saved') return false;
      if (kind !== 'all' && self.kindOf(w) !== kind) return false;
      if (cat !== 'all' && w.category !== cat) return false;
      return !q || (w.name + ' ' + w.shortDescription + ' ' + w.category).toLowerCase().indexOf(q) !== -1;
    });
    var live = apps.filter(U.isLive);
    var soon = apps.filter(function (a) { return !U.isLive(a); }).concat(bench);

    if (!apps.length && !bench.length) {
      var savedEmpty = (cat === 'Saved' || cat === 'saved') && !q;
      return (
        '<div class="store-empty">' + window.VyomaArt.mascot(savedEmpty ? 'crossed' : 'think', 'empty-art') +
          '<h2>' + (savedEmpty ? 'No saved apps yet' : 'Nothing on this shelf yet') + '</h2>' +
          '<p>' + (savedEmpty ? 'Tap the heart on any app page to keep it here.' : 'Try another word, or clear the filters to see everything.') + '</p>' +
          '<button type="button" class="btn btn-secondary" id="btn-clear-filters">Clear filters</button>' +
        '</div>'
      );
    }

    var out = '';

    // Featured tiles (only while browsing)
    var featured = live.filter(function (a) { return a.featureGraphic || (a.graphics && a.graphics.featureGraphic); }).slice(0, 4);
    if (browsing && featured.length === 1) {
      var fa = featured[0];
      var fn = U.splitName(fa.name);
      out +=
        '<section class="store-section" aria-labelledby="ec-title">' +
          '<div class="store-section__head"><h2 id="ec-title">Editor&rsquo;s choice</h2><span class="hand">hand-picked</span></div>' +
          '<a href="/store/' + U.escapeHTML(fa.slug) + '" class="feature card">' +
            '<span class="feature__media"><img src="' + U.safeUrl(fa.featureGraphic || fa.graphics.featureGraphic) + '" alt="" width="1200" height="670" loading="lazy"></span>' +
            '<span class="feature__body">' +
              '<span class="app-ident"><img class="app-icon app-icon--lg" src="' + U.safeUrl(fa.icon, '/assets/images/logo.png') + '" alt="" width="72" height="72">' +
              '<span><span class="app-ident__name" style="display:block;">' + U.escapeHTML(fn.title) + '</span><span class="app-ident__sub">' + U.escapeHTML(fa.category || '') + ' &middot; ' + self.kindLabel(fa) + ' &middot; free</span></span></span>' +
              '<span class="prose" style="white-space:normal;">' + U.escapeHTML(fa.shortDescription || fn.subtitle || '') + '</span>' +
              '<span class="action-row"><span class="btn btn-primary">Get it free ' + U.icons.arrowRight(16) + '</span></span>' +
            '</span>' +
          '</a>' +
        '</section>';
    } else if (browsing && featured.length) {
      out +=
        '<section class="store-section" aria-labelledby="ec-title">' +
          '<div class="store-section__head"><h2 id="ec-title">Editor&rsquo;s choice</h2><span class="hand">hand-picked</span></div>' +
          '<div class="feature-strip">' +
            featured.map(function (a) {
              var n = U.splitName(a.name);
              return '<a href="/store/' + U.escapeHTML(a.slug) + '" class="feature-tile">' +
                '<img class="feature-tile__img" src="' + U.safeUrl(a.featureGraphic || a.graphics.featureGraphic) + '" alt="" width="1200" height="670" loading="lazy">' +
                '<span class="feature-tile__bar">' +
                  '<img class="app-icon app-icon--sm" src="' + U.safeUrl(a.icon, '/assets/images/logo.png') + '" alt="" width="44" height="44">' +
                  '<span class="feature-tile__text"><strong>' + U.escapeHTML(n.title) + '</strong><span>' + U.escapeHTML(a.shortDescription || n.subtitle || '') + '</span></span>' +
                  self.getButton(a) +
                '</span>' +
              '</a>';
            }).join('') +
          '</div>' +
        '</section>';
    }

    // Top charts
    if (browsing && live.length >= 3) {
      var charts = live.slice().sort(function (a, b) { return (b.downloadCount || 0) - (a.downloadCount || 0) || (b.rating || 0) - (a.rating || 0); }).slice(0, 6);
      out +=
        '<section class="store-section" aria-labelledby="charts-title">' +
          '<div class="store-section__head"><h2 id="charts-title">Top charts</h2><span class="hand">most installed</span></div>' +
          '<ol class="chart-list">' +
            charts.map(function (a, i) {
              var n = U.splitName(a.name);
              return '<li><a href="/store/' + U.escapeHTML(a.slug) + '" class="chart-row">' +
                '<span class="chart-row__rank">' + (i + 1) + '</span>' +
                '<img class="app-icon app-icon--md" src="' + U.safeUrl(a.icon, '/assets/images/logo.png') + '" alt="" width="56" height="56" loading="lazy">' +
                '<span class="chart-row__text"><strong>' + U.escapeHTML(n.title) + '</strong><span>' + U.escapeHTML(a.category || '') + ' &middot; ' + self.kindLabel(a) + ' &middot; ' + U.plural(a.downloadCount || 0, 'install') + '</span></span>' +
                self.getButton(a) +
              '</a></li>';
            }).join('') +
          '</ol>' +
        '</section>';
    }

    var heading = q ? 'Results for &ldquo;' + U.escapeHTML(state.searchQuery.trim()) + '&rdquo;' : ((cat === 'Saved' || cat === 'saved') ? 'Your saved apps' : (cat !== 'all' ? U.escapeHTML(cat) : 'Available now'));
    if (live.length) {
      out +=
        '<section class="store-section" aria-labelledby="shelf-title">' +
          '<div class="store-section__head"><h2 id="shelf-title">' + heading + '</h2><span class="store-summary">' + U.plural(live.length, 'item') + '</span></div>' +
          '<div class="app-grid">' + live.map(function (a) { return self.card(a); }).join('') + '</div>' +
        '</section>';
    }
    if (soon.length) {
      out +=
        '<section class="store-section" aria-labelledby="soon-title">' +
          '<div class="store-section__head"><h2 id="soon-title">On the workbench</h2><span class="store-summary">' + U.plural(soon.length, 'item') + ' coming soon</span></div>' +
          '<div class="app-grid">' + soon.map(function (a) { return self.card(a); }).join('') + '</div>' +
        '</section>';
    }
    return out;
  }
};
