/**
 * Vyoma Pocket — 404 view
 */
window.NotFoundView = {
  render: function () {
    return (
      '<div class="view"><section class="section"><div class="container narrow">' +
        '<div class="empty-note">' + window.VyomaArt.mascot('think', 'empty-art') +
          '<span class="eyebrow">page 404</span>' +
          '<h1>This page fell off the shelf</h1>' +
          '<p>The link may be old or mistyped. Everything else is right where you left it.</p>' +
          '<p style="margin-top:8px; display:flex; gap:10px; justify-content:center; flex-wrap:wrap;"><a href="/" class="btn btn-primary">Go home</a><a href="/store" class="btn btn-secondary">Browse the store</a></p>' +
        '</div>' +
      '</div></section></div>'
    );
  }
};
