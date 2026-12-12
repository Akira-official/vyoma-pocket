/**
 * Vyoma Pocket — Blog list and article views
 */
window.BlogView = {
  renderList: function () {
    var U = window.VyomaUtils;
    var posts = window.VyomaState.get().blogs || [];

    var body;
    if (!posts.length) {
      body =
        '<div class="empty-note">' + window.VyomaArt.mascot('laptop', 'empty-art') +
          '<h2>The first entry is being written</h2>' +
          '<p>Notes on how we build small, fast, private apps are coming soon. Meanwhile, the store is open.</p>' +
          '<p style="margin-top:8px;"><a href="/store" class="btn btn-primary">Browse the store</a></p>' +
        '</div>';
    } else {
      body = '<div class="blog-grid">' + posts.map(function (p) {
        return (
          '<a href="/blog/' + U.escapeHTML(p.slug) + '" class="blog-card reveal">' +
            (p.coverImage ? '<img class="blog-card__cover" src="' + U.safeUrl(p.coverImage) + '" alt="" width="640" height="360" loading="lazy">' : '') +
            '<span class="blog-card__meta"><span class="meta-chip">' + U.escapeHTML(p.category || 'Notes') + '</span>' + U.escapeHTML(p.readTime || '') + (p.date ? ' &middot; ' + U.formatDate(p.date) : '') + '</span>' +
            '<h2>' + U.escapeHTML(p.title) + '</h2>' +
            '<p>' + U.escapeHTML(p.summary || '') + '</p>' +
            '<span class="blog-card__more">Read the entry ' + U.icons.arrowRight(16) + '</span>' +
          '</a>'
        );
      }).join('') + '</div>';
    }

    return (
      '<div class="view view--blog"><section class="section" style="padding-top:32px;"><div class="container">' +
        '<div class="section-head"><span class="eyebrow">from the workshop</span><h1 class="section-title" style="font-size:clamp(42px,9vw,64px);">The Pocket <em>journal</em></h1>' +
        '<p class="section-sub">Build notes, product thinking and tips for getting more out of small apps.</p></div>' +
        body +
      '</div></section></div>'
    );
  },

  renderArticle: function (slug) {
    var U = window.VyomaUtils;
    var post = (window.VyomaState.get().blogs || []).find(function (p) { return p.slug === slug; });
    if (!post) {
      return (
        '<div class="view"><section class="section"><div class="container narrow"><div class="empty-note">' + window.VyomaArt.mascot('think', 'empty-art') +
          '<h1>That entry isn&rsquo;t here</h1><p>It may have been moved or unpublished.</p>' +
          '<p style="margin-top:8px;"><a href="/blog" class="btn btn-primary">Back to the journal</a></p>' +
        '</div></div></section></div>'
      );
    }
    var content = Array.isArray(post.content) ? post.content : U.decodeEntities(post.content || '').split(/\n\s*\n/);
    var paras = content.map(function (p) { return p.trim() ? '<p>' + U.escapeHTML(p.trim()) + '</p>' : ''; }).join('');

    return (
      '<div class="view view--article"><section class="section" style="padding-top:28px;"><div class="container">' +
        '<article class="article">' +
          '<nav aria-label="Breadcrumb"><ol class="breadcrumbs"><li><a href="/">Home</a></li><li><a href="/blog">Journal</a></li><li aria-current="page">' + U.escapeHTML(post.title) + '</li></ol></nav>' +
          '<div class="blog-card__meta" style="padding:0;"><span class="meta-chip">' + U.escapeHTML(post.category || 'Notes') + '</span>' +
            (post.date ? '<time datetime="' + U.escapeHTML(post.date) + '">' + U.formatDate(post.date) + '</time>' : '') +
            (post.readTime ? ' &middot; ' + U.escapeHTML(post.readTime) : '') +
            (post.author ? ' &middot; by ' + U.escapeHTML(post.author) : '') +
          '</div>' +
          '<h1>' + U.escapeHTML(post.title) + '</h1>' +
          (post.coverImage ? '<img class="article__cover" src="' + U.safeUrl(post.coverImage) + '" alt="" width="760" height="420">' : '') +
          '<div class="article__body">' + paras + '</div>' +
        '</article>' +
      '</div></section></div>'
    );
  }
};
