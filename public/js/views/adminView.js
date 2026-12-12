/**
 * Vyoma Pocket — Google Play Console / App Store Standard Admin Publishing Suite
 * Includes: Store Listing Studio, Asset Studio, Reviews Moderation, Issue Logs, Blog CMS Studio, and Live Health Diagnostics
 */
window.AdminView = {
  _isVerified: false,

  isAuthenticated: function () {
    return this._isVerified && !!localStorage.getItem("vyoma_admin_token");
  },

  getCurrentUser: function () {
    try {
      var raw = localStorage.getItem("vyoma_admin_user");
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  renderLoading: function () {
    return (
      '<section class="section"><div class="container" style="text-align:center; padding:80px 16px;">' +
        '<div style="width:44px; height:44px; border:3px solid var(--border); border-top-color:var(--orange); border-radius:50%; animation:spinDot 1s linear infinite; margin:0 auto 16px;"></div>' +
        '<h2 style="font-size:19px; font-weight:800; color:var(--ink); margin-bottom:6px;">Verifying Admin Credentials...</h2>' +
        '<p style="color:var(--ink-muted); font-size:13.5px; margin:0;">Establishing secure session with Vyoma Cloud Gateway</p>' +
      '</div></section>'
    );
  },

  render: function () {
    if (!this.isAuthenticated()) {
      return this.renderLogin();
    }
    return this.renderDashboard();
  },

  renderLogin: function () {
    var svgLock = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
    var svgShield = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';
    var svgArrowRight = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';

    return (
      '<section class="section"><div class="container">' +
        '<div style="max-width:440px; margin:40px auto 60px;" class="reveal">' +
          '<div class="admin-form-panel" style="text-align:center; padding:44px 32px;">' +
            '<div style="width:60px; height:60px; border-radius:var(--radius-lg); background:var(--orange-soft); color:var(--orange); display:flex; align-items:center; justify-content:center; margin:0 auto 16px;">' +
              svgLock +
            '</div>' +
            '<h1 style="font-size:26px; margin-bottom:6px;">Publisher Console Sign In</h1>' +
            '<p style="color:var(--ink-soft); font-size:14px; margin-bottom:24px;">Sign in with your authorized admin account to manage store listings, releases, assets, and blog articles.</p>' +

            '<form id="admin-login-form">' +
              '<div class="form-field" style="text-align:left;">' +
                '<label class="form-field__label">Publisher Email / Admin ID</label>' +
                '<input class="form-field__control" type="email" name="username" placeholder="admin@vyomagroup.online" autocomplete="username" required>' +
              '</div>' +
              '<div class="form-field" style="text-align:left;">' +
                '<label class="form-field__label">Password</label>' +
                '<input class="form-field__control" type="password" name="password" placeholder="••••••••••••" autocomplete="current-password" required>' +
              '</div>' +

              '<button type="submit" class="btn btn-primary btn-lg" style="width:100%; display:flex; align-items:center; justify-content:center; gap:8px; margin-top:16px;">' +
                '<span>Sign In to Console</span>' + svgArrowRight +
              '</button>' +
            '</form>' +
          '</div>' +
        '</div>' +
      '</div></section>'
    );
  },

  renderDashboard: function () {
    var state = window.VyomaState.get();
    var stats = state.stats || {};
    var apps = state.apps || [];
    var blogs = state.blogs || [];
    var isWsConnected = window.VyomaWS.isConnected();
    var user = this.getCurrentUser() || { email: "admin@vyomagroup.online", role: "superadmin" };

    var svgPlus = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
    var svgBox = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>';
    var svgStar = '<svg viewBox="0 0 24 24" width="14" height="14" fill="#FF5B00"><path d="M12 2l2.4 4.8 5.3.8-3.8 3.7.9 5.3L12 16.1l-4.8 2.5.9-5.3L4.3 7.6l5.3-.8L12 2z"/></svg>';
    var svgTools = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>';
    var svgBook = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
    var svgRefresh = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>';
    var svgLock = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
    var svgDownload = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
    var svgPulse = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>';

    var appsRowsHtml = apps.map(function (app) {
      var iconStyle = app.icon ? 'background-image:url(' + app.icon + ');' : "";
      return (
        '<tr>' +
          '<td>' +
            '<div class="table-app-cell">' +
              '<div class="table-app-icon" style="' + iconStyle + '; border-radius:12px; width:44px; height:44px; min-width:44px; min-height:44px; flex-shrink:0;"></div>' +
              '<div style="min-width:0;">' +
                '<div class="table-app-name">' + window.VyomaUtils.escapeHTML(app.name) + '</div>' +
                '<div class="table-app-slug">/' + window.VyomaUtils.escapeHTML(app.slug) + ' &middot; v' + window.VyomaUtils.escapeHTML(app.version || "1.0.0") + '</div>' +
              '</div>' +
            '</div>' +
          '</td>' +
          '<td><span class="meta-chip">' + window.VyomaUtils.escapeHTML(app.category || "Utility") + '</span></td>' +
          '<td>' + svgDownload + ' <strong>' + (app.downloads || "0") + '</strong></td>' +
          '<td>' + svgStar + ' ' + (app.rating ? app.rating.toFixed(1) : "5.0") + ' (' + (app.reviewCount || 0) + ')</td>' +
          '<td><span class="status-tag status-tag--' + (app.status || "available") + '">' + (app.status || "available") + '</span></td>' +
          '<td>' +
            '<div style="display:flex; gap:6px;">' +
              '<a href="/store/' + app.slug + '" class="table-action-btn">View</a>' +
              '<button type="button" class="table-action-btn" data-edit-slug="' + app.slug + '">Edit</button>' +
              '<button type="button" class="table-action-btn table-action-btn--delete" data-delete-slug="' + app.slug + '">Delete</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join("");

    var blogRowsHtml = blogs.map(function (blog) {
      return (
        '<tr>' +
          '<td>' +
            '<div style="font-weight:700; color:var(--ink);">' + window.VyomaUtils.escapeHTML(blog.title) + '</div>' +
            '<div style="font-size:12px; color:var(--ink-muted);">/' + window.VyomaUtils.escapeHTML(blog.slug) + ' &middot; ' + window.VyomaUtils.escapeHTML(blog.date || "") + '</div>' +
          '</td>' +
          '<td><span class="meta-chip">' + window.VyomaUtils.escapeHTML(blog.category || "General") + '</span></td>' +
          '<td>' + window.VyomaUtils.escapeHTML(blog.author || "Vyoma Team") + '</td>' +
          '<td>' + window.VyomaUtils.escapeHTML(blog.readTime || "3 min read") + '</td>' +
          '<td>' +
            '<div style="display:flex; gap:6px;">' +
              '<a href="/blog/' + blog.slug + '" class="table-action-btn">Read</a>' +
              '<button type="button" class="table-action-btn" data-edit-blog-slug="' + blog.slug + '">Edit</button>' +
              '<button type="button" class="table-action-btn table-action-btn--delete" data-delete-blog-slug="' + blog.slug + '">Delete</button>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );
    }).join("");

    return (
      '<section class="section"><div class="container">' +
        '<div class="admin-header">' +
          '<div class="admin-header-row">' +
            '<div>' +
              '<h1 class="admin-title">Publisher Console</h1>' +
              '<p class="admin-sub">Logged in as: <strong style="color:var(--orange-dark);">' + user.email + '</strong> &middot; Organization: <span class="meta-chip">Vyoma Group Developer Account</span></p>' +
            '</div>' +
            '<div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">' +
              '<!-- Interactive Live Site Health & Cloud Diagnostics Popup Button -->' +
              '<button type="button" id="btn-cloud-health-status" class="live-status-pill" style="cursor:pointer; border:1px solid rgba(16,185,129,0.35); background:rgba(16,185,129,0.08); padding:6px 14px; border-radius:var(--radius-pill); transition:all 180ms ease;" title="Click to view live site health & cloud diagnostics">' +
                '<span class="live-dot" style="' + (isWsConnected ? '' : 'background:#EF4444; box-shadow:none;') + '"></span>' +
                '<span style="font-weight:700;">' + (isWsConnected ? 'Supabase Cloud Synced' : 'Connecting...') + '</span>' +
                '<span style="font-size:11px; opacity:0.75; margin-left:4px;">(Health ⚡)</span>' +
              '</button>' +
              '<button type="button" class="btn btn-secondary" id="btn-admin-logout" style="padding:8px 16px; font-size:13px; display:inline-flex; align-items:center; gap:6px;">' +
                svgLock + '<span>Sign Out</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="admin-stats-grid">' +
          '<div class="admin-stat-card">' +
            '<div class="admin-stat-icon admin-stat-icon--apps"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h7"/></svg></div>' +
            '<div><div class="admin-stat-num" id="admin-stat-apps">' + (stats.totalApps || apps.length) + '</div><div class="admin-stat-label">Published Store Apps</div></div>' +
          '</div>' +
          '<div class="admin-stat-card">' +
            '<div class="admin-stat-icon admin-stat-icon--downloads"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg></div>' +
            '<div><div class="admin-stat-num" id="admin-stat-downloads">' + (stats.totalDownloads || 0).toLocaleString() + '</div><div class="admin-stat-label">Verified Installs</div></div>' +
          '</div>' +
          '<div class="admin-stat-card">' +
            '<div class="admin-stat-icon admin-stat-icon--reviews"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/></svg></div>' +
            '<div><div class="admin-stat-num" id="admin-stat-reviews">' + (stats.totalReviews || 0) + '</div><div class="admin-stat-label">User Reviews</div></div>' +
          '</div>' +
          '<div class="admin-stat-card">' +
            '<div class="admin-stat-icon admin-stat-icon--issues"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L2.5 17a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg></div>' +
            '<div><div class="admin-stat-num" id="admin-stat-issues">' + (stats.totalIssues || 0) + '</div><div class="admin-stat-label">Support Inquiries</div></div>' +
          '</div>' +
        '</div>' +

        '<div class="admin-tabs">' +
          '<button type="button" class="admin-tab-btn is-active" data-admin-tab="publish">' + svgPlus + ' Store Listing & Asset Studio</button>' +
          '<button type="button" class="admin-tab-btn" data-admin-tab="catalog">' + svgBox + ' App Catalog (' + apps.length + ')</button>' +
          '<button type="button" class="admin-tab-btn" data-admin-tab="blogs">' + svgBook + ' Blog & Journal Studio (' + blogs.length + ')</button>' +
          '<button type="button" class="admin-tab-btn" data-admin-tab="reviews">' + svgStar + ' Reviews Moderation</button>' +
          '<button type="button" class="admin-tab-btn" data-admin-tab="issues">' + svgTools + ' User Bug Reports</button>' +
        '</div>' +

        '<!-- Tab 1: Google Play Standard Store Listing & Asset Studio -->' +
        '<div id="admin-tab-panel-publish" class="admin-form-panel">' +
          '<div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:24px; border-bottom:1px solid var(--border); padding-bottom:16px;">' +
            '<div>' +
              '<h2 style="font-size:24px; margin-bottom:6px;" id="admin-form-title">Store Listing & Asset Studio</h2>' +
              '<p style="color:var(--ink-soft); font-size:14px;" id="admin-form-desc">Publish or modify your app store metadata, graphics assets, platform binaries, and mandatory developer compliance links.</p>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary" id="btn-cancel-edit" style="display:none; padding:8px 16px; font-size:13px;">Cancel Edit</button>' +
          '</div>' +

          '<form id="admin-app-upload-form" enctype="multipart/form-data">' +
            '<input type="hidden" name="isEditing" id="form-is-editing" value="false">' +
            '<input type="hidden" name="originalSlug" id="form-original-slug" value="">' +

            '<!-- SECTION 1: Core App Identity -->' +
            '<div style="margin-bottom:32px;">' +
              '<h3 style="font-size:16px; font-weight:800; color:var(--orange-dark); text-transform:uppercase; letter-spacing:0.05em; margin-bottom:16px;">1. App Identity & Category</h3>' +
              '<div class="admin-form-grid">' +
                '<div class="form-field">' +
                  '<label class="form-field__label">App Name (up to 50 chars)<span class="required-mark">*</span></label>' +
                  '<input class="form-field__control" type="text" name="name" id="form-app-name" placeholder="e.g. Invoicely — Professional GST & Tax Invoicing" required maxlength="60">' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Package / Store Slug (Unique ID)<span class="required-mark">*</span></label>' +
                  '<input class="form-field__control" type="text" name="slug" id="form-app-slug" placeholder="e.g. invoicely" required>' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Primary Store Category<span class="required-mark">*</span></label>' +
                  '<select class="form-field__control" name="category" id="form-app-cat">' +
                    '<option value="Productivity" selected>Productivity</option>' +
                    '<option value="Utility">Utility</option>' +
                    '<option value="Finance">Finance</option>' +
                    '<option value="Health">Health & Fitness</option>' +
                    '<option value="Education">Education</option>' +
                  '</select>' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label" for="form-app-kind">Listing type</label>' +
                  '<select class="form-field__control" name="kind" id="form-app-kind">' +
                    '<option value="app" selected>App (web + installable)</option>' +
                    '<option value="software">Software (desktop download)</option>' +
                    '<option value="web">Web tool (runs in the browser)</option>' +
                  '</select>' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label" for="form-app-size">Download size (e.g. 120 KB)</label>' +
                  '<input class="form-field__control" type="text" name="size" id="form-app-size" maxlength="20" placeholder="e.g. 120 KB">' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Developer / Organization Name</label>' +
                  '<input class="form-field__control" type="text" name="developer" id="form-app-dev" value="Vyoma Group" placeholder="e.g. Vyoma Group">' +
                '</div>' +

                '<div class="form-field" style="grid-column:1 / -1;">' +
                  '<label class="form-field__label">Tags / Keywords (comma separated)</label>' +
                  '<input class="form-field__control" type="text" name="tags" id="form-app-tags" placeholder="e.g. Invoice, GST, Billing, Tax, Accounting, Receipt">' +
                '</div>' +

                '<div class="form-field" style="grid-column:1 / -1;">' +
                  '<div style="display:flex; justify-content:space-between;">' +
                    '<label class="form-field__label">Short Description (max 80 chars)<span class="required-mark">*</span></label>' +
                    '<span id="short-char-counter" style="font-size:12px; color:var(--ink-muted);">0 / 80</span>' +
                  '</div>' +
                  '<input class="form-field__control" type="text" name="shortDescription" id="form-app-short" placeholder="A single punchy summary sentence for store cards..." maxlength="80" required>' +
                '</div>' +

                '<div class="form-field" style="grid-column:1 / -1;">' +
                  '<label class="form-field__label">Full Description (Features, Workflow, Specs)<span class="required-mark">*</span></label>' +
                  '<textarea class="form-field__control" name="description" id="form-app-desc" rows="5" placeholder="Detailed description of features, benefits, privacy guarantees, and usage..." required></textarea>' +
                '</div>' +

                '<div class="form-field" style="grid-column:1 / -1;">' +
                  '<label class="form-field__label">Release Notes / What\'s New in this Version</label>' +
                  '<textarea class="form-field__control" name="changelog" id="form-app-changelog" rows="3" placeholder="• Added custom company logo upload&#10;• Added UPI QR payment codes&#10;• 100% offline persistence"></textarea>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<!-- SECTION 2: Play Store Graphics & Visual Assets Studio with Height & Width Criteria -->' +
            '<div style="margin-bottom:32px; background:var(--bg); border:1px solid var(--border); border-radius:18px; padding:26px;">' +
              '<div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:16px; flex-wrap:wrap; gap:10px;">' +
                '<div>' +
                  '<h3 style="font-size:16px; font-weight:800; color:var(--orange-dark); text-transform:uppercase; letter-spacing:0.05em; margin-bottom:4px;">2. Play Store Graphics & Visual Assets Studio</h3>' +
                  '<p style="font-size:13px; color:var(--ink-soft); margin:0;">Upload and edit all visual assets with exact width & height specifications. Delete, replace, or add new assets anytime.</p>' +
                '</div>' +
                '<span class="meta-chip" style="background:var(--orange-soft); color:var(--orange-dark); font-weight:700; font-size:12px;">Google Play & Apple Spec Enforced</span>' +
              '</div>' +

              '<div class="admin-form-grid">' +
                '<!-- 1. App Icon with 512x512 Criteria -->' +
                '<div class="form-field" style="background:var(--surface-card); border:1px solid var(--border); border-radius:14px; padding:18px;">' +
                  '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
                    '<label class="form-field__label" style="margin:0; font-weight:800;">App Icon / Logo</label>' +
                    '<span class="meta-chip" style="background:var(--bg-secondary); color:var(--ink-soft); font-size:11px; font-weight:700;">512 &times; 512 px &bull; 1:1</span>' +
                  '</div>' +
                  '<p style="font-size:11.5px; color:var(--ink-muted); margin-bottom:12px;">PNG or WEBP with alpha transparency &bull; 32-bit color &bull; Max 5MB</p>' +

                  '<div class="upload-dropzone" id="dropzone-icon" style="text-align:center; padding:18px 12px;">' +
                    '<div id="preview-icon-box" style="width:72px; height:72px; border-radius:18px; background:var(--surface-solid); border:1px solid var(--border); margin:0 auto 10px; display:flex; align-items:center; justify-content:center; overflow:hidden; box-shadow:var(--shadow-sm); position:relative;">' +
                      '<span style="font-size:26px;">📱</span>' +
                    '</div>' +
                    '<div id="icon-dim-badge" style="display:none; font-size:11px; font-weight:700; color:#059669; margin-bottom:6px;">✓ 512 &times; 512 px Validated</div>' +
                    '<p style="font-size:12.5px; font-weight:700; margin-bottom:2px;">Select new Icon or drag here</p>' +
                    '<input type="file" name="icon" accept="image/*" id="input-icon" style="display:none;">' +
                    '<div class="file-chosen-pill" id="pill-icon" style="display:none; margin-top:6px;"></div>' +
                  '</div>' +
                  '<div style="display:flex; gap:6px; margin-top:8px;">' +
                    '<input class="form-field__control" type="text" name="iconUrl" id="form-app-iconurl" placeholder="Or paste icon image URL" style="font-size:12.5px;">' +
                    '<button type="button" id="btn-delete-icon" class="btn btn-secondary" style="display:none; padding:6px 10px; font-size:12px; color:#EF4444;" title="Reset Icon">&times;</button>' +
                  '</div>' +
                '</div>' +

                '<!-- 2. Feature Graphic Banner with 1024x500 Criteria -->' +
                '<div class="form-field" style="background:var(--surface-card); border:1px solid var(--border); border-radius:14px; padding:18px;">' +
                  '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
                    '<label class="form-field__label" style="margin:0; font-weight:800;">Feature Graphic Banner</label>' +
                    '<span class="meta-chip" style="background:var(--bg-secondary); color:var(--ink-soft); font-size:11px; font-weight:700;">1024 &times; 500 (or 16:9)</span>' +
                  '</div>' +
                  '<p style="font-size:11.5px; color:var(--ink-muted); margin-bottom:12px;">JPEG or 24-bit PNG &bull; Landscape &bull; Widescreen 16:9 / 2:1 ratio</p>' +

                  '<div class="upload-dropzone" id="dropzone-feature" style="text-align:center; padding:18px 12px;">' +
                    '<div id="preview-feature-box" style="width:100%; max-width:240px; height:110px; border-radius:12px; background:var(--surface-solid); border:1px solid var(--border); margin:0 auto 10px; display:flex; align-items:center; justify-content:center; overflow:hidden; box-shadow:var(--shadow-sm); position:relative;">' +
                      '<span style="font-size:26px;">🖼️</span>' +
                    '</div>' +
                    '<div id="feature-dim-badge" style="display:none; font-size:11px; font-weight:700; color:#059669; margin-bottom:6px;">✓ 1024 &times; 576 px Validated</div>' +
                    '<p style="font-size:12.5px; font-weight:700; margin-bottom:2px;">Select new Banner or drag here</p>' +
                    '<input type="file" name="featureGraphic" accept="image/*" id="input-feature" style="display:none;">' +
                    '<div class="file-chosen-pill" id="pill-feature" style="display:none; margin-top:6px;"></div>' +
                  '</div>' +
                  '<div style="display:flex; gap:6px; margin-top:8px;">' +
                    '<input class="form-field__control" type="text" name="featureGraphicUrl" id="form-app-featureurl" placeholder="Or paste banner image URL" style="font-size:12.5px;">' +
                    '<button type="button" id="btn-delete-feature-graphic" class="btn btn-secondary" style="display:none; padding:6px 10px; font-size:12px; color:#EF4444;" title="Remove Banner">&times;</button>' +
                  '</div>' +
                '</div>' +

                '<!-- 3. Screenshots Gallery with 1080x1920 / 1920x1080 Criteria -->' +
                '<div class="form-field" style="grid-column:1 / -1; background:var(--surface-card); border:1px solid var(--border); border-radius:14px; padding:20px;">' +
                  '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-wrap:wrap; gap:8px;">' +
                    '<div>' +
                      '<label class="form-field__label" style="margin:0; font-weight:800; font-size:14px;">App Screenshots Gallery Manager</label>' +
                      '<p style="font-size:12px; color:var(--ink-muted); margin:2px 0 0;">Upload 2 to 8 screenshots. Recommended: <strong>1080 &times; 1920 px (9:16 Mobile)</strong> or <strong>1920 &times; 1080 px (16:9 Desktop)</strong>.</p>' +
                    '</div>' +
                    '<span id="admin-screens-count-label" class="meta-chip" style="font-size:12px; font-weight:700; background:var(--orange-soft); color:var(--orange-dark);">0 screenshots</span>' +
                  '</div>' +

                  '<!-- Interactive Thumbnails Grid with Delete & Reorder -->' +
                  '<div id="admin-screenshots-preview-gallery" style="display:grid; grid-template-columns:repeat(auto-fill, minmax(130px, 1fr)); gap:12px; margin:16px 0;"></div>' +

                  '<div class="upload-dropzone" id="dropzone-screenshots" style="text-align:center; padding:24px 20px; border:2px dashed var(--orange-soft-2); background:var(--bg);">' +
                    '<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="var(--orange)" stroke-width="1.8" style="margin-bottom:6px;"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>' +
                    '<p style="font-size:13.5px; font-weight:700; margin-bottom:2px;">+ Add Screenshots (Drag & drop or click to browse)</p>' +
                    '<span style="font-size:11.5px; color:var(--ink-muted);">Supports PNG, JPG, WEBP &bull; Max 8MB each</span>' +
                    '<input type="file" name="screenshots" accept="image/*" multiple id="input-screenshots" style="display:none;">' +
                    '<div class="file-chosen-pill" id="pill-screenshots" style="display:none; margin-top:8px;"></div>' +
                  '</div>' +

                  '<!-- URL Paste Adder for Screenshots -->' +
                  '<div style="display:flex; gap:8px; margin-top:12px;">' +
                    '<input class="form-field__control" type="text" id="admin-add-screenshot-url-input" placeholder="Or paste screenshot image URL to append..." style="font-size:13px;">' +
                    '<button type="button" class="btn btn-secondary" id="btn-add-screenshot-url" style="font-size:12.5px; white-space:nowrap; padding:8px 16px;">+ Add URL</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<!-- SECTION 3: Platform Packages & Binary Distribution -->' +
            '<div style="margin-bottom:32px;">' +
              '<h3 style="font-size:16px; font-weight:800; color:var(--orange-dark); text-transform:uppercase; letter-spacing:0.05em; margin-bottom:16px;">3. Platform Binaries & Live Links</h3>' +
              '<div class="admin-form-grid">' +
                '<div class="form-field">' +
                  '<label class="form-field__label">Live Web App / PWA URL<span class="required-mark">*</span></label>' +
                  '<input class="form-field__control" type="text" name="webUrl" id="form-app-weburl" placeholder="/apps/invoicely/" value="/apps/invoicely/" required>' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Android Package (.apk) [Coming Soon / Optional]</label>' +
                  '<div class="upload-dropzone" id="dropzone-apk" style="padding:14px; text-align:center;">' +
                    '<p style="font-size:12.5px; font-weight:700;">🤖 Select .apk installer binary</p>' +
                    '<input type="file" name="apk" accept=".apk" id="input-apk" style="display:none;">' +
                    '<div class="file-chosen-pill" id="pill-apk" style="display:none;"></div>' +
                  '</div>' +
                  '<input class="form-field__control" type="text" name="apkUrl" id="form-app-apkurl" placeholder="Leave empty for Coming Soon" style="margin-top:6px;">' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Windows Package (.exe) [Coming Soon / Optional]</label>' +
                  '<div class="upload-dropzone" id="dropzone-exe" style="padding:14px; text-align:center;">' +
                    '<p style="font-size:12.5px; font-weight:700;">💻 Select .exe installer binary</p>' +
                    '<input type="file" name="exe" accept=".exe" id="input-exe" style="display:none;">' +
                    '<div class="file-chosen-pill" id="pill-exe" style="display:none;"></div>' +
                  '</div>' +
                  '<input class="form-field__control" type="text" name="exeUrl" id="form-app-exeurl" placeholder="Leave empty for Coming Soon" style="margin-top:6px;">' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Version Name & Version Code</label>' +
                  '<div style="display:flex; gap:10px;">' +
                    '<input class="form-field__control" type="text" name="version" id="form-app-ver" placeholder="2.0.0" value="2.0.0" style="flex:1;">' +
                    '<input class="form-field__control" type="number" name="versionCode" id="form-app-vercode" placeholder="20" value="20" style="max-width:90px;">' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<!-- SECTION 4: Mandatory Legal, Privacy & Developer Compliance Links -->' +
            '<div style="margin-bottom:32px; background:var(--surface-card); border:1px solid var(--border); border-radius:14px; padding:24px;">' +
              '<h3 style="font-size:16px; font-weight:800; color:var(--orange-dark); text-transform:uppercase; letter-spacing:0.05em; margin-bottom:6px;">4. Legal, Privacy & Developer Support Links</h3>' +
              '<p style="font-size:13px; color:var(--ink-soft); margin-bottom:20px;">Required by Google Play & Apple App Store compliance policies for verified distribution.</p>' +

              '<div class="admin-form-grid">' +
                '<div class="form-field">' +
                  '<label class="form-field__label">Privacy Policy URL (Mandatory)<span class="required-mark">*</span></label>' +
                  '<input class="form-field__control" type="url" name="privacyPolicyUrl" id="form-app-privacy" placeholder="https://vyomagroup.online/privacy" value="https://vyomagroup.online/privacy" required>' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Terms of Service / EULA URL</label>' +
                  '<input class="form-field__control" type="url" name="termsOfServiceUrl" id="form-app-terms" placeholder="https://vyomagroup.online/terms" value="https://vyomagroup.online/terms">' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Developer Support Email<span class="required-mark">*</span></label>' +
                  '<input class="form-field__control" type="email" name="supportEmail" id="form-app-supemail" placeholder="support@vyomagroup.online" value="support@vyomagroup.online" required>' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Official Support / Documentation Portal</label>' +
                  '<input class="form-field__control" type="url" name="supportUrl" id="form-app-supurl" placeholder="https://vyomagroup.online/support" value="https://vyomagroup.online/support">' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Source Code / GitHub Repository</label>' +
                  '<input class="form-field__control" type="url" name="githubUrl" id="form-app-github" placeholder="https://github.com/vyomagroup/invoicely" value="https://github.com/vyomagroup/invoicely">' +
                '</div>' +

                '<div class="form-field">' +
                  '<label class="form-field__label">Content Rating & Age Suitability</label>' +
                  '<select class="form-field__control" name="contentRating" id="form-app-rating">' +
                    '<option value="Everyone (3+)" selected>Everyone (3+) &bull; Safe for all audiences</option>' +
                    '<option value="Teen (12+)">Teen (12+)</option>' +
                    '<option value="Mature (17+)">Mature (17+)</option>' +
                  '</select>' +
                '</div>' +
              '</div>' +
            '</div>' +

            '<div style="display:flex; gap:12px; margin-top:28px;">' +
              '<button type="submit" class="btn btn-primary btn-lg" id="btn-admin-submit" style="flex:1; padding:14px; font-size:16px; font-weight:800;">🚀 Publish & Deploy Micro App</button>' +
            '</div>' +
          '</form>' +
        '</div>' +

        '<!-- Tab 2: Apps Catalog Table -->' +
        '<div id="admin-tab-panel-catalog" class="admin-table-panel" style="display:none;">' +
          '<h2 style="font-size:22px; margin-bottom:16px;">Published Store Catalog (' + apps.length + ')</h2>' +
          '<table class="admin-table">' +
            '<thead>' +
              '<tr>' +
                '<th>App Details</th>' +
                '<th>Category</th>' +
                '<th>Installs</th>' +
                '<th>Rating</th>' +
                '<th>Status</th>' +
                '<th>Actions</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody id="admin-apps-tbody">' +
              (appsRowsHtml || '<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--ink-muted);">No apps in catalog.</td></tr>') +
            '</tbody>' +
          '</table>' +
        '</div>' +

        '<!-- Tab 3: Blog / Journal CMS Studio -->' +
        '<div id="admin-tab-panel-blogs" class="admin-form-panel" style="display:none;">' +
          '<div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:24px; border-bottom:1px solid var(--border); padding-bottom:16px;">' +
            '<div>' +
              '<h2 style="font-size:24px; margin-bottom:6px;" id="admin-blog-form-title">Blog & Journal CMS Studio</h2>' +
              '<p style="color:var(--ink-soft); font-size:14px;">Publish rich editorial articles, technical breakdowns, release announcements, and guides directly to the live journal.</p>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary" id="btn-cancel-blog-edit" style="display:none; padding:8px 16px; font-size:13px;">Cancel Edit</button>' +
          '</div>' +

          '<form id="admin-blog-upload-form" style="margin-bottom:36px;">' +
            '<input type="hidden" name="isEditing" id="form-blog-is-editing" value="false">' +
            '<input type="hidden" name="originalSlug" id="form-blog-original-slug" value="">' +

            '<div class="admin-form-grid">' +
              '<div class="form-field">' +
                '<label class="form-field__label">Article Title<span class="required-mark">*</span></label>' +
                '<input class="form-field__control" type="text" name="title" id="form-blog-title" placeholder="e.g. Zero-Knowledge Offline Cryptography in Modern Web Apps" required>' +
              '</div>' +

              '<div class="form-field">' +
                '<label class="form-field__label">Article URL Slug (Unique)<span class="required-mark">*</span></label>' +
                '<input class="form-field__control" type="text" name="slug" id="form-blog-slug" placeholder="e.g. zero-knowledge-offline-cryptography" required>' +
              '</div>' +

              '<div class="form-field">' +
                '<label class="form-field__label">Author / Byline</label>' +
                '<input class="form-field__control" type="text" name="author" id="form-blog-author" value="Vyoma Editorial Team" placeholder="e.g. Vyoma Editorial Team">' +
              '</div>' +

              '<div class="form-field">' +
                '<label class="form-field__label">Category / Topic</label>' +
                '<select class="form-field__control" name="category" id="form-blog-cat">' +
                  '<option value="Engineering" selected>Engineering</option>' +
                  '<option value="Philosophy">Philosophy</option>' +
                  '<option value="Security">Security</option>' +
                  '<option value="Productivity">Productivity</option>' +
                  '<option value="Tutorial">Tutorial</option>' +
                '</select>' +
              '</div>' +

              '<div class="form-field">' +
                '<label class="form-field__label">Estimated Read Time</label>' +
                '<input class="form-field__control" type="text" name="readTime" id="form-blog-readtime" value="4 min read" placeholder="e.g. 4 min read">' +
              '</div>' +

              '<div class="form-field">' +
                '<label class="form-field__label">Cover Image URL (Optional)</label>' +
                '<input class="form-field__control" type="text" name="coverUrl" id="form-blog-coverurl" placeholder="https://example.com/cover.jpg or /assets/images/..."> ' +
              '</div>' +

              '<div class="form-field" style="grid-column:1 / -1;">' +
                '<label class="form-field__label">Summary / Excerpt (shown on article cards)<span class="required-mark">*</span></label>' +
                '<textarea class="form-field__control" name="summary" id="form-blog-summary" rows="2" placeholder="Brief summary of key takeaways..." required></textarea>' +
              '</div>' +

              '<div class="form-field" style="grid-column:1 / -1;">' +
                '<label class="form-field__label">Article Content (Markdown / Paragraphs separated by blank lines)<span class="required-mark">*</span></label>' +
                '<textarea class="form-field__control" name="content" id="form-blog-content" rows="8" placeholder="Write full article content here. Separate paragraphs with a blank line..." required></textarea>' +
              '</div>' +
            '</div>' +

            '<div style="display:flex; gap:12px; margin-top:20px;">' +
              '<button type="submit" class="btn btn-primary btn-lg" id="btn-admin-blog-submit" style="flex:1; padding:14px; font-size:15px; font-weight:800;">✍️ Publish Article to Journal</button>' +
            '</div>' +
          '</form>' +

          '<h3 style="font-size:18px; margin-bottom:12px;">Published Journal Articles (' + blogs.length + ')</h3>' +
          '<table class="admin-table">' +
            '<thead>' +
              '<tr>' +
                '<th>Article Details</th>' +
                '<th>Category</th>' +
                '<th>Author</th>' +
                '<th>Read Time</th>' +
                '<th>Actions</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody id="admin-blogs-tbody">' +
              (blogRowsHtml || '<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--ink-muted);">No blog posts yet.</td></tr>') +
            '</tbody>' +
          '</table>' +
        '</div>' +

        '<!-- Tab 4: Reviews Moderation -->' +
        '<div id="admin-tab-panel-reviews" class="admin-table-panel" style="display:none;">' +
          '<div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px;">' +
            '<h2 style="font-size:22px;">Community Reviews Moderation</h2>' +
            '<button type="button" class="btn btn-secondary" id="btn-refresh-reviews" style="font-size:12px; padding:6px 12px; display:inline-flex; align-items:center; gap:6px;">' + svgRefresh + '<span>Refresh Reviews</span></button>' +
          '</div>' +
          '<div id="admin-reviews-container">' +
            '<p style="color:var(--ink-muted); padding:16px;">Loading reviews from Supabase...</p>' +
          '</div>' +
        '</div>' +

        '<!-- Tab 5: Bug Reports Log -->' +
        '<div id="admin-tab-panel-issues" class="admin-table-panel" style="display:none;">' +
          '<div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px;">' +
            '<h2 style="font-size:22px;">Support Inquiries & Bug Reports</h2>' +
            '<button type="button" class="btn btn-secondary" id="btn-refresh-issues" style="font-size:12px; padding:6px 12px; display:inline-flex; align-items:center; gap:6px;">' + svgRefresh + '<span>Refresh Issues</span></button>' +
          '</div>' +
          '<div id="admin-issues-container">' +
            '<p style="color:var(--ink-muted); padding:16px;">Loading bug reports from Supabase...</p>' +
          '</div>' +
        '</div>' +

        '<!-- Live Site Health & Cloud Diagnostics Popup Modal -->' +
        '<div id="modal-cloud-health" style="display:none; position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.6); backdrop-filter:blur(10px); z-index:999; align-items:center; justify-content:center; padding:16px;">' +
          '<div style="background:var(--surface-solid); border-radius:24px; max-width:580px; width:100%; padding:32px; box-shadow:var(--shadow-modal); border:1px solid var(--border); animation:fluidViewEnter 240ms ease;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; border-bottom:1px solid var(--border); padding-bottom:14px;">' +
              '<div style="display:flex; align-items:center; gap:10px;">' +
                '<span class="live-dot" style="background:#10B981; width:12px; height:12px;"></span>' +
                '<h2 style="font-size:20px; font-weight:800; margin:0; color:var(--ink);">Live Site Health & Cloud Diagnostics</h2>' +
              '</div>' +
              '<button type="button" id="btn-close-health-modal" style="background:none; border:none; font-size:24px; cursor:pointer; color:var(--ink-muted);">&times;</button>' +
            '</div>' +

            '<div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:24px;" id="health-metrics-grid">' +
              '<div style="background:var(--surface-card); border:1px solid var(--border); border-radius:14px; padding:14px;">' +
                '<div style="font-size:12px; color:var(--ink-muted); font-weight:700;">Backend Engine</div>' +
                '<div style="font-size:16px; font-weight:800; color:#059669; margin-top:2px;" id="health-server-status">🟢 120Hz Online</div>' +
                '<div style="font-size:11.5px; color:var(--ink-soft); margin-top:4px;" id="health-uptime-val">Node.js Express Server</div>' +
              '</div>' +

              '<div style="background:var(--surface-card); border:1px solid var(--border); border-radius:14px; padding:14px;">' +
                '<div style="font-size:12px; color:var(--ink-muted); font-weight:700;">WebSocket Sync Engine</div>' +
                '<div style="font-size:16px; font-weight:800; color:#3B82F6; margin-top:2px;" id="health-ws-status">⚡ ' + (isWsConnected ? "Connected" : "Reconnecting") + '</div>' +
                '<div style="font-size:11.5px; color:var(--ink-soft); margin-top:4px;" id="health-ws-clients">Real-time Bi-directional Broadcast</div>' +
              '</div>' +

              '<div style="background:var(--surface-card); border:1px solid var(--border); border-radius:14px; padding:14px;">' +
                '<div style="font-size:12px; color:var(--ink-muted); font-weight:700;">Supabase Cloud DB</div>' +
                '<div style="font-size:16px; font-weight:800; color:#059669; margin-top:2px;" id="health-supabase-status">✓ Synced & Operational</div>' +
                '<div style="font-size:11.5px; color:var(--ink-soft); margin-top:4px;" id="health-db-latency">Latency: &lt; 2ms</div>' +
              '</div>' +

              '<div style="background:var(--surface-card); border:1px solid var(--border); border-radius:14px; padding:14px;">' +
                '<div style="font-size:12px; color:var(--ink-muted); font-weight:700;">Play Protect Safety</div>' +
                '<div style="font-size:16px; font-weight:800; color:#A78BFA; margin-top:2px;">🛡️ Verified Safe</div>' +
                '<div style="font-size:11.5px; color:var(--ink-soft); margin-top:4px;">0 Trackers &bull; Zero Telemetry</div>' +
              '</div>' +
            '</div>' +

            '<div style="background:var(--orange-soft); border:1px solid var(--orange-soft-2); border-radius:14px; padding:14px 18px; margin-bottom:24px; font-size:13px; color:var(--ink-soft);">' +
              '<strong>Cloud Synchronized:</strong> Changes made anywhere in the publisher studio instantly stream across all active user devices without page refreshes.' +
            '</div>' +

            '<div style="display:flex; justify-content:space-between; gap:12px;">' +
              '<button type="button" class="btn btn-secondary" id="btn-ping-diagnostics" style="flex:1; padding:10px; font-size:13.5px; display:inline-flex; align-items:center; justify-content:center; gap:6px;">' +
                svgRefresh + '<span>Run Live Ping</span>' +
              '</button>' +
              '<button type="button" class="btn btn-primary" id="btn-done-health-modal" style="flex:1; padding:10px; font-size:13.5px;">' +
                'Done' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

      '</div></section>'
    );
  }
};
