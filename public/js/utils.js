/**
 * Vyoma Pocket — shared helpers and icons.
 * Loaded first in the browser bundle and also by the server-side renderer,
 * so it must not touch the DOM at load time.
 */
(function (root) {
  var ENTITY_DECODE = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'" };

  // Server stores some text pre-escaped; decode first so nothing is ever double-escaped on screen
  function decodeEntities(str) {
    return String(str).replace(/&(amp|lt|gt|quot|#39|#x27);/g, function (m) { return ENTITY_DECODE[m] || m; });
  }

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return decodeEntities(str).replace(/[&<>'"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch];
    });
  }

  // Only allow same-site paths or http(s) links in href/src attributes
  function safeUrl(url, fallback) {
    var u = decodeEntities(String(url || '')).trim();
    if (!u) return fallback || '';
    if (/^\/(?!\/)/.test(u) || /^https?:\/\//i.test(u) || /^mailto:/i.test(u)) return escapeHTML(u);
    return fallback || '';
  }

  // "Invoicely — Professional GST & Tax Invoice Generator" -> { title: "Invoicely", subtitle: "Professional GST & Tax Invoice Generator" }
  function splitName(name) {
    var n = decodeEntities(name || '');
    var parts = n.split(/\s+[—–-]\s+/);
    return { title: parts[0] || n, subtitle: parts.slice(1).join(' — ') };
  }

  function isLive(app) {
    return (app && (app.status || 'available')) === 'available';
  }

  function formatDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return escapeHTML(iso);
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return d.getUTCDate() + ' ' + months[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }

  function plural(n, one, many) {
    return n + ' ' + (n === 1 ? one : (many || one + 's'));
  }

  function svg(paths, size, extra) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + paths + '</svg>';
  }

  var ICONS = {
    arrowRight: function (s) { return svg('<path d="M5 12h14M13 6l6 6-6 6"/>', s || 18); },
    arrowLeft: function (s) { return svg('<path d="M19 12H5M11 6l-6 6 6 6"/>', s || 18); },
    check: function (s) { return svg('<path d="m5 12 5 5 9-10"/>', s || 15, ' stroke-width="2.4"'); },
    star: function (s) { return '<svg viewBox="0 0 24 24" width="' + (s || 15) + '" height="' + (s || 15) + '" fill="currentColor" class="star" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>'; },
    globe: function (s) { return svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>', s || 18); },
    windows: function (s) { return '<svg viewBox="0 0 24 24" width="' + (s || 17) + '" height="' + (s || 17) + '" fill="currentColor" aria-hidden="true"><path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z"/></svg>'; },
    android: function (s) { return svg('<rect x="5" y="9" width="14" height="10" rx="2"/><path d="M8 9a4 4 0 0 1 8 0M9 5 8 3.5M15 5l1-1.5"/>', s || 17); },
    heart: function (s) { return '<svg viewBox="0 0 24 24" width="' + (s || 22) + '" height="' + (s || 22) + '" fill="currentColor" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>'; },
    share: function (s) { return svg('<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>', s || 20); },
    search: function (s) { return svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', s || 19); },
    bolt: function (s) { return svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', s || 15); },
    lock: function (s) { return svg('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', s || 15); },
    target: function (s) { return svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>', s || 15); },
    shield: function (s) { return svg('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>', s || 19); },
    noAds: function (s) { return svg('<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>', s || 19); },
    wifi: function (s) { return svg('<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>', s || 19); },
    download: function (s) { return svg('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', s || 15); },
    send: function (s) { return svg('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>', s || 17); },
    external: function (s) { return svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', s || 13); }
  };

  root.VyomaUtils = {
    escapeHTML: escapeHTML,
    decodeEntities: decodeEntities,
    safeUrl: safeUrl,
    splitName: splitName,
    isLive: isLive,
    formatDate: formatDate,
    plural: plural,
    icons: ICONS
  };
})(typeof window !== 'undefined' ? window : this);
