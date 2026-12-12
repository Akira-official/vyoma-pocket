/**
 * Vyoma Pocket — SEO metadata for every route.
 * Shared by the server (initial HTML) and the browser (client-side navigation),
 * so titles, descriptions, canonicals and structured data never drift apart.
 */
(function (root) {
  var SITE = 'https://pocket.vyomagroup.online';
  var BRAND = 'Vyoma Pocket';
  var DEFAULT_IMAGE = '/assets/images/og-pocket.jpg';
  var LOGO = '/assets/icons/pwa/pocket-512.png?v=2';

  function U() { return root.VyomaUtils; }
  function clip(str, max) {
    var s = String(str || '').replace(/\s+/g, ' ').trim();
    if (s.length <= max) return s;
    return s.slice(0, max - 1).replace(/[\s,.;:—-]+\S*$/, '') + '…';
  }
  function abs(path) { return /^https?:\/\//.test(path) ? path : SITE + path; }

  function organization() {
    return {
      '@type': 'Organization',
      '@id': SITE + '/#organization',
      name: 'Vyoma Group',
      url: 'https://vyomagroup.online/',
      logo: { '@type': 'ImageObject', url: 'https://vyomagroup.online/assets/img/vyoma-logo.png', width: 512, height: 512 },
      email: 'support@vyomagroup.online',
      sameAs: ['https://vyomagroup.online/', 'https://vyomagroup.online/products/pocket/', 'https://site.vyomagroup.online/'],
      areaServed: 'IN'
    };
  }

  function website() {
    return {
      '@type': 'WebSite',
      '@id': SITE + '/#website',
      url: SITE + '/',
      name: BRAND,
      alternateName: ['Pocket Apps', 'Vyoma Pocket App Store', 'Pocket by Vyoma Group'],
      image: { '@type': 'ImageObject', url: abs(LOGO), width: 512, height: 512, caption: 'Vyoma Pocket logo' },
      description: 'Free, private micro apps by Vyoma Group, including an offline GST invoice generator.',
      inLanguage: 'en-IN',
      publisher: { '@id': SITE + '/#organization' },
      potentialAction: {
        '@type': 'SearchAction',
        target: { '@type': 'EntryPoint', urlTemplate: SITE + '/store?q={search_term_string}' },
        'query-input': 'required name=search_term_string'
      }
    };
  }

  function breadcrumbs(items) {
    return {
      '@type': 'BreadcrumbList',
      itemListElement: items.map(function (it, i) {
        return { '@type': 'ListItem', position: i + 1, name: it[0], item: abs(it[1]) };
      })
    };
  }

  function softwareApp(app) {
    var u = U();
    var n = u.splitName(app.name);
    var platforms = app.platforms || {};
    // Every live app installs from the browser on all of these
    var os = ['Android', 'iOS', 'Windows', 'macOS', 'Linux', 'ChromeOS'];
    var reviews = app.reviews || [];
    var node = {
      '@type': 'SoftwareApplication',
      '@id': abs('/store/' + app.slug) + '#app',
      name: n.title,
      alternateName: u.decodeEntities(app.name),
      description: u.decodeEntities(app.description || app.shortDescription || ''),
      url: abs('/store/' + app.slug),
      image: abs(app.featureGraphic || DEFAULT_IMAGE),
      thumbnailUrl: abs(app.icon || '/assets/images/logo.png'),
      applicationCategory: (app.category || '').toLowerCase() === 'finance' ? 'FinanceApplication' : 'BusinessApplication',
      applicationSubCategory: app.category || 'Productivity',
      operatingSystem: os.join(', '),
      softwareVersion: app.version || '1.0.0',
      releaseNotes: u.decodeEntities(app.changelog || '') || undefined,
      datePublished: app.createdAt || undefined,
      dateModified: app.updatedAt || undefined,
      inLanguage: 'en-IN',
      isAccessibleForFree: true,
      keywords: (app.tags || []).join(', ') || undefined,
      screenshot: (app.screenshots || []).map(abs),
      installUrl: app.binaries && app.binaries.webUrl ? abs(app.binaries.webUrl) : undefined,
      downloadUrl: app.binaries && app.binaries.exeUrl ? abs(app.binaries.exeUrl) : undefined,
      contentRating: app.contentRating || undefined,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR', availability: 'https://schema.org/InStock' },
      author: { '@id': SITE + '/#organization' },
      publisher: { '@id': SITE + '/#organization' }
    };
    if (reviews.length) {
      node.aggregateRating = { '@type': 'AggregateRating', ratingValue: Number(app.rating || 5).toFixed(1), ratingCount: reviews.length, bestRating: '5', worstRating: '1' };
      node.review = reviews.slice(0, 5).map(function (r) {
        return {
          '@type': 'Review',
          author: { '@type': 'Person', name: u.decodeEntities(r.author || 'Anonymous') },
          datePublished: r.date,
          reviewBody: u.decodeEntities(r.comment || ''),
          reviewRating: { '@type': 'Rating', ratingValue: String(r.rating), bestRating: '5', worstRating: '1' }
        };
      });
    }
    return JSON.parse(JSON.stringify(node)); // drops undefined fields
  }

  /**
   * meta(path, state, query) -> { status, title, description, canonical, robots, image, type, jsonld[] }
   */
  function meta(path, state, query) {
    var u = U();
    var apps = (state && state.apps) || [];
    var blogs = (state && state.blogs) || [];
    var live = apps.filter(u.isLive);
    var m;
    var out = { status: 200, robots: 'index, follow, max-image-preview:large, max-snippet:-1', image: DEFAULT_IMAGE, imageAlt: 'Vyoma Pocket: free micro apps by Vyoma Group', type: 'website', canonical: path, jsonld: [] };

    if (path === '/') {
      out.title = 'Vyoma Pocket — Free Offline Micro Apps & GST Invoice Generator';
      out.description = 'Free, private micro apps by Vyoma Group. Make GST invoices with Invoicely, plus focused tools that work offline with no ads, no sign-up and no tracking.';
      var faqs = (root.VyomaContent && root.VyomaContent.faqs) || [];
      out.jsonld = [organization(), website(), {
        '@type': 'ItemList',
        name: 'Apps on Vyoma Pocket',
        itemListElement: live.map(function (a, i) { return { '@type': 'ListItem', position: i + 1, url: abs('/store/' + a.slug), name: u.splitName(a.name).title }; })
      }];
      if (faqs.length) {
        out.jsonld.push({ '@type': 'FAQPage', mainEntity: faqs.map(function (f) { return { '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }; }) });
      }
    } else if (path === '/store') {
      out.title = 'App Store — Free Productivity, Utility & Finance Micro Apps | ' + BRAND;
      out.description = 'Browse every Vyoma Pocket app: a free GST invoice generator and upcoming tools for focus, notes, images, QR codes, bill splitting and unit conversion. Offline-first, no ads.';
      out.jsonld = [organization(), {
        '@type': 'CollectionPage', name: 'Vyoma Pocket App Store', url: abs('/store'),
        isPartOf: { '@id': SITE + '/#website' },
        mainEntity: { '@type': 'ItemList', itemListElement: live.map(function (a, i) { return { '@type': 'ListItem', position: i + 1, url: abs('/store/' + a.slug), name: u.splitName(a.name).title }; }) }
      }, breadcrumbs([['Home', '/'], ['Store', '/store']])];
      if (query && query.q) out.robots = 'noindex, follow';
    } else if ((m = path.match(/^\/store\/([a-z0-9_-]+)$/i))) {
      var app = apps.find(function (a) { return a.slug === m[1]; });
      if (!app) return notFound(path);
      var n = u.splitName(app.name);
      var isInvoice = /invoice/i.test(app.name + ' ' + (app.tags || []).join(' '));
      out.title = isInvoice
        ? n.title + ' — Free GST Invoice Generator Online (Works Offline) | ' + BRAND
        : n.title + (n.subtitle ? ' — ' + n.subtitle : '') + ' | ' + BRAND;
      out.description = clip(u.decodeEntities(isInvoice
        ? 'Create GST and tax invoices free in 30 seconds. Add your logo, UPI QR code and any currency, then print or download a clean A4 PDF. No sign-up, works offline.'
        : (app.shortDescription || app.description || '')), 158);
      out.image = app.featureGraphic || DEFAULT_IMAGE;
      out.imageAlt = n.title + ' by Vyoma Group';
      out.type = 'product';
      out.jsonld = [organization(), softwareApp(app), breadcrumbs([['Home', '/'], ['Store', '/store'], [n.title, '/store/' + app.slug]])];
      if (!u.isLive(app)) out.robots = 'noindex, follow';
    } else if (path === '/blog') {
      out.title = 'Blog — Build Notes & Tips for Small, Private Apps | ' + BRAND;
      out.description = 'Notes from the Vyoma Pocket workshop: how we build fast, private, offline-first micro apps, plus tips for invoicing and everyday productivity.';
      out.jsonld = [organization(), { '@type': 'Blog', name: 'Vyoma Pocket Blog', url: abs('/blog'), publisher: { '@id': SITE + '/#organization' },
        blogPost: blogs.map(function (b) { return { '@type': 'BlogPosting', headline: u.decodeEntities(b.title), url: abs('/blog/' + b.slug), datePublished: b.date }; }) },
        breadcrumbs([['Home', '/'], ['Blog', '/blog']])];
      if (!blogs.length) out.robots = 'noindex, follow';
    } else if ((m = path.match(/^\/blog\/([a-z0-9_-]+)$/i))) {
      var post = blogs.find(function (b) { return b.slug === m[1]; });
      if (!post) return notFound(path);
      out.title = clip(u.decodeEntities(post.title), 60) + ' | ' + BRAND + ' Blog';
      out.description = clip(u.decodeEntities(post.summary || post.content || ''), 158);
      out.type = 'article';
      if (post.coverImage) out.image = post.coverImage;
      out.jsonld = [organization(), {
        '@type': 'BlogPosting', headline: clip(u.decodeEntities(post.title), 110), description: out.description,
        image: abs(out.image), datePublished: post.date, dateModified: post.updatedAt || post.date,
        author: { '@type': 'Person', name: u.decodeEntities(post.author || 'Vyoma Group') },
        publisher: { '@id': SITE + '/#organization' }, mainEntityOfPage: abs(path)
      }, breadcrumbs([['Home', '/'], ['Blog', '/blog'], [u.decodeEntities(post.title), path]])];
    } else if (path === '/report-issue') {
      out.title = 'Report an Issue or Send Feedback | ' + BRAND;
      out.description = 'Found a bug in a Vyoma Pocket app or have a feature idea? Send it straight to the team that builds the apps.';
      out.jsonld = [organization(), breadcrumbs([['Home', '/'], ['Report an issue', '/report-issue']])];
    } else if (path === '/admin') {
      out.title = 'Publisher Console | ' + BRAND;
      out.description = 'Sign in to the Vyoma Pocket publisher console.';
      out.robots = 'noindex, nofollow';
      out.jsonld = [];
    } else {
      return notFound(path);
    }
    return out;
  }

  function notFound(path) {
    return {
      status: 404, title: 'Page not found | ' + BRAND,
      description: 'This page is not on the shelf. Browse free micro apps by Vyoma Group instead.',
      canonical: path, robots: 'noindex, follow', image: DEFAULT_IMAGE, imageAlt: 'Vyoma Pocket', type: 'website', jsonld: []
    };
  }

  function headTags(info) {
    var e = U().escapeHTML;
    var url = abs(info.canonical === '/' ? '/' : info.canonical);
    var tags = [
      '<title>' + e(info.title) + '</title>',
      '<meta name="description" content="' + e(info.description) + '">',
      '<meta name="robots" content="' + info.robots + '">',
      '<link rel="canonical" href="' + e(url) + '">',
      '<link rel="alternate" hreflang="en-IN" href="' + e(url) + '">',
      '<link rel="alternate" hreflang="x-default" href="' + e(url) + '">',
      '<meta property="og:site_name" content="' + BRAND + '">',
      '<meta property="og:locale" content="en_IN">',
      '<meta property="og:type" content="' + (info.type === 'article' ? 'article' : 'website') + '">',
      '<meta property="og:title" content="' + e(info.title) + '">',
      '<meta property="og:description" content="' + e(info.description) + '">',
      '<meta property="og:url" content="' + e(url) + '">',
      '<meta property="og:image" content="' + e(abs(info.image)) + '">',
      '<meta property="og:image:alt" content="' + e(info.imageAlt) + '">',
      info.image === DEFAULT_IMAGE ? '<meta property="og:image:width" content="1200">' : '',
      info.image === DEFAULT_IMAGE ? '<meta property="og:image:height" content="630">' : '',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="twitter:title" content="' + e(info.title) + '">',
      '<meta name="twitter:description" content="' + e(info.description) + '">',
      '<meta name="twitter:image" content="' + e(abs(info.image)) + '">',
      '<meta name="twitter:image:alt" content="' + e(info.imageAlt) + '">'
    ].filter(Boolean);
    if (info.jsonld && info.jsonld.length) {
      var graph = JSON.stringify({ '@context': 'https://schema.org', '@graph': info.jsonld }).replace(/</g, '\\u003c');
      tags.push('<script type="application/ld+json">' + graph + '</script>');
    }
    return tags.join('\n  ');
  }

  // Browser: keep the head in sync after client-side navigation
  function applyToDocument(path, state) {
    if (typeof document === 'undefined') return;
    var info = meta(path, state, Object.fromEntries ? Object.fromEntries(new URLSearchParams(location.search)) : {});
    document.title = info.title;
    function set(sel, attr, val) {
      var el = document.head.querySelector(sel);
      if (el) el.setAttribute(attr, val);
    }
    var url = abs(info.canonical);
    set('meta[name="description"]', 'content', info.description);
    set('meta[name="robots"]', 'content', info.robots);
    set('link[rel="canonical"]', 'href', url);
    set('meta[property="og:title"]', 'content', info.title);
    set('meta[property="og:description"]', 'content', info.description);
    set('meta[property="og:url"]', 'content', url);
    set('meta[property="og:image"]', 'content', abs(info.image));
    set('meta[property="og:image:alt"]', 'content', info.imageAlt);
    set('meta[name="twitter:image"]', 'content', abs(info.image));
    set('meta[name="twitter:image:alt"]', 'content', info.imageAlt);
    set('meta[name="twitter:title"]', 'content', info.title);
    set('meta[name="twitter:description"]', 'content', info.description);
  }

  root.VyomaSEO = { SITE: SITE, meta: meta, headTags: headTags, applyToDocument: applyToDocument, abs: abs };
})(typeof window !== 'undefined' ? window : this);
