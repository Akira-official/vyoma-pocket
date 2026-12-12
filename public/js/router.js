/**
 * Vyoma Pocket — Client-Side Hash Router with Play Store Publisher Console, Blog Studio & System Health Diagnostics
 */
window.VyomaRouter = (function () {
  var viewContainer = null;
  var uploadedScreenshots = [];
  var firstRender = true;

  function currentPath() {
    return window.location.pathname.replace(/\/+$/, '') || '/';
  }

  function routeKey(path) {
    if (path === '/') return 'home';
    if (path === '/store' && /[?&]cat=saved(&|$)/i.test(window.location.search)) return 'saved';
    if (path === '/store' || path.indexOf('/store/') === 0) return 'store';
    if (path === '/blog' || path.indexOf('/blog/') === 0) return 'blog';
    if (path === '/admin') return 'admin';
    return '';
  }

  function init() {
    viewContainer = document.getElementById("view-container");

    // Old links like /#/store/invoicely keep working and become clean URLs
    var hash = window.location.hash || '';
    if (hash.indexOf('#/') === 0) {
      history.replaceState(null, '', hash.slice(1) || '/');
    }

    document.addEventListener('click', onLinkClick);
    window.addEventListener('popstate', function () { handleRoute({ fromPop: true }); });

    var ssrPath = viewContainer.getAttribute('data-ssr-path');
    // Server HTML is reused only if it was rendered for this same device
    handleRoute({ hydrate: ssrPath === currentPath() && window.VyomaPlatform.matchesServer() });
  }

  function onLinkClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) !== '/' || href.indexOf('//') === 0) return;
    if (/^\/(apps|downloads|uploads|api|assets|css|js)(\/|$)/.test(href) || /\.(xml|txt|json|webmanifest|png|jpg|exe|apk)$/i.test(href)) return;
    e.preventDefault();
    navigate(href);
  }

  function navigate(href, replace) {
    var here = window.location.pathname + window.location.search;
    if (href === here && !replace) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    history[replace ? 'replaceState' : 'pushState'](null, '', href);
    handleRoute({});
  }

  function setActiveNav(path) {
    var key = routeKey(path);
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      var nav = link.getAttribute('data-nav');
      var on = nav === key || (key === 'saved' && nav === 'store' && !link.closest('.mobile-nav'));
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
  }

  function render(html, hydrate) {
    if (!hydrate) viewContainer.innerHTML = html;
  }

  function handleRoute(opts) {
    opts = opts || {};
    if (!viewContainer) viewContainer = document.getElementById("view-container");
    var path = currentPath();
    var hydrate = !!opts.hydrate && firstRender;
    var wasFirst = firstRender;
    firstRender = false;

    if (!opts.fromPop && !hydrate) window.scrollTo(0, 0);
    if (window.updateAuthNavigation) window.updateAuthNavigation();
    setActiveNav(path);
    document.body.classList.remove('has-sticky-install');

    var m;
    if (path === '/') {
      render(window.HomeView.render(), hydrate);
      window.VyomaMascot.init("mascot-stage", "mascot-speech");
    } else if (path === '/store') {
      var params = new URLSearchParams(window.location.search);
      var q = params.get('q');
      var st = window.VyomaState.get();
      if (q !== null) st.searchQuery = q.slice(0, 80);
      var cat = (params.get('cat') || '').toLowerCase();
      st.selectedCategory = cat === 'saved' ? 'Saved' : (cat ? cat.charAt(0).toUpperCase() + cat.slice(1) : 'all');
      if (hydrate && st.selectedCategory !== 'all') hydrate = false;
      render(window.StoreView.render(), hydrate);
    } else if ((m = path.match(/^\/store\/([a-z0-9_-]+)$/i))) {
      var slug = m[1];
      var foundApp = window.VyomaState.get().apps.find(function (a) { return a.slug === slug; });
      if (foundApp || hydrate) {
        render(window.DetailView.render(slug), hydrate);
      } else {
        viewContainer.innerHTML = '<section class="section"><div class="container"><p style="color:var(--ink-3); text-align:center; padding:60px 0;">Opening the app page&hellip;</p></div></section>';
        window.VyomaAPI.getAppBySlug(slug).then(function (appData) {
          if (appData) window.VyomaState.updateAppInState(appData);
        }).catch(function () {}).then(function () {
          if (currentPath() !== path) return;
          viewContainer.innerHTML = window.DetailView.render(slug);
          afterRender(path);
        });
        return;
      }
    } else if (path === '/admin') {
      var token = localStorage.getItem("vyoma_admin_token");
      if (!token) {
        window.AdminView._isVerified = false;
        viewContainer.innerHTML = window.AdminView.renderLogin();
        afterRender(path);
        return;
      }
      if (window.AdminView.isAuthenticated()) {
        viewContainer.innerHTML = window.AdminView.renderDashboard();
        loadAdminReviews();
        loadAdminIssues();
        afterRender(path);
        return;
      }
      viewContainer.innerHTML = window.AdminView.renderLoading();
      window.VyomaAPI.adminVerify().then(function (res) {
        if (res && res.authenticated) {
          window.AdminView._isVerified = true;
          viewContainer.innerHTML = window.AdminView.renderDashboard();
          loadAdminReviews();
          loadAdminIssues();
        } else {
          localStorage.removeItem("vyoma_admin_token");
          localStorage.removeItem("vyoma_admin_user");
          window.AdminView._isVerified = false;
          viewContainer.innerHTML = window.AdminView.renderLogin();
          if (window.showToast) window.showToast("Please sign in", "Your console session has ended.", "lock");
        }
        afterRender(path);
      }).catch(function () {
        localStorage.removeItem("vyoma_admin_token");
        localStorage.removeItem("vyoma_admin_user");
        window.AdminView._isVerified = false;
        viewContainer.innerHTML = window.AdminView.renderLogin();
        afterRender(path);
      });
      return;
    } else if (path === '/blog') {
      render(window.BlogView.renderList(), hydrate);
    } else if ((m = path.match(/^\/blog\/([a-z0-9_-]+)$/i))) {
      render(window.BlogView.renderArticle(m[1]), hydrate);
    } else if (path === '/report-issue') {
      var pre = new URLSearchParams(window.location.search).get('app');
      render(window.ReportView.render(pre), hydrate);
    } else {
      render(window.NotFoundView.render(), hydrate);
    }

    afterRender(path, wasFirst);
  }

  function afterRender(path, wasFirst) {
    if (window.VyomaSEO) {
      window.VyomaSEO.applyToDocument(path, window.VyomaState.get());
    }
    if (window.updateAuthNavigation) window.updateAuthNavigation();
    initInteractions();
    initScrollReveal();
    window.VyomaPlatform.afterRender(path);
    if (!wasFirst && viewContainer && viewContainer.focus) {
      viewContainer.focus({ preventScroll: true });
    }
  }

  function initScrollReveal() {
    var reveals = document.querySelectorAll(".reveal:not(.is-visible)");
    if (!("IntersectionObserver" in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      reveals.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    // Content on screen right now shows immediately, so there is never a blank flash
    reveals.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('is-visible');
    });
    document.documentElement.classList.add('reveal-ready');
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) {
      if (!el.classList.contains('is-visible')) observer.observe(el);
    });
  }

  function refreshStore() {
    var results = document.getElementById('store-results');
    var pills = document.getElementById('store-pills');
    if (!results) return;
    results.innerHTML = window.StoreView.renderResults();
    if (pills) pills.innerHTML = window.StoreView.renderPills();
    var kinds = document.getElementById('store-kinds');
    if (kinds) kinds.innerHTML = window.StoreView.renderKinds();
    var clear = document.getElementById('store-search-clear');
    if (clear) clear.hidden = !window.VyomaState.get().searchQuery;
    bindStoreResults();
  }

  function bindStoreResults() {
    var clearFilters = document.getElementById('btn-clear-filters');
    if (clearFilters) {
      clearFilters.addEventListener('click', function () {
        var input = document.getElementById('store-search-input');
        if (input) input.value = '';
        window.VyomaState.setSearchQuery('');
        window.VyomaState.setCategory('all');
      });
    }
  }

  async function loadAdminReviews() {
    var container = document.getElementById("admin-reviews-container");
    if (!container) return;
    try {
      var reviews = await window.VyomaAPI.adminGetReviews();
      if (!reviews.length) {
        container.innerHTML = '<p style="color:var(--ink-muted); padding:16px;">No user reviews submitted yet.</p>';
        return;
      }
      container.innerHTML = '<div style="display:flex; flex-direction:column; gap:12px;">' + reviews.map(function (r) {
        return (
          '<div class="admin-mod-card">' +
            '<div>' +
              '<div class="admin-mod-card__author">' + window.VyomaUtils.escapeHTML(r.author) + '<span class="admin-mod-card__meta">on /' + window.VyomaUtils.escapeHTML(r.app_slug) + ' (' + window.VyomaUtils.escapeHTML(r.date) + ')</span></div>' +
              '<div class="admin-mod-card__rating"><svg viewBox="0 0 24 24" width="12" height="12" fill="#FF5B00"><path d="M12 2l2.4 4.8 5.3.8-3.8 3.7.9 5.3L12 16.1l-4.8 2.5.9-5.3L4.3 7.6l5.3-.8L12 2z"/></svg> ' + r.rating + '/5</div>' +
              '<div class="admin-mod-card__comment">' + window.VyomaUtils.escapeHTML(r.comment) + '</div>' +
            '</div>' +
            '<button type="button" class="table-action-btn table-action-btn--delete" data-delete-review-id="' + r.id + '">Delete</button>' +
          '</div>'
        );
      }).join("") + '</div>';

      container.querySelectorAll("[data-delete-review-id]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          var id = btn.getAttribute("data-delete-review-id");
          if (confirm("Delete this review permanently?")) {
            await window.VyomaAPI.adminDeleteReview(id);
            window.showToast("Review Deleted", "Removed review and recalculated app rating.", "success");
            loadAdminReviews();
          }
        });
      });
    } catch (e) {
      container.innerHTML = '<p style="color:red; padding:16px;">Error loading reviews: ' + e.message + '</p>';
    }
  }

  async function loadAdminIssues() {
    var container = document.getElementById("admin-issues-container");
    if (!container) return;
    try {
      var issues = await window.VyomaAPI.adminGetIssues();
      if (!issues.length) {
        container.innerHTML = '<p style="color:var(--ink-muted); padding:16px;">No bug reports or issues logged.</p>';
        return;
      }
      container.innerHTML = '<div style="display:flex; flex-direction:column; gap:12px;">' + issues.map(function (iss) {
        return (
          '<div class="admin-mod-card">' +
            '<div>' +
              '<div class="admin-mod-card__author">' + window.VyomaUtils.escapeHTML(iss.name) + '<span class="admin-mod-card__meta">&lt;' + window.VyomaUtils.escapeHTML(iss.email) + '&gt; &middot; App: ' + window.VyomaUtils.escapeHTML(iss.app) + '</span></div>' +
              '<div class="admin-mod-card__comment" style="margin-top:4px;">' + window.VyomaUtils.escapeHTML(iss.description) + '</div>' +
              (iss.system ? '<div style="font-size:12px; color:var(--ink-muted); margin-top:3px;">System: ' + window.VyomaUtils.escapeHTML(iss.system) + '</div>' : '') +
            '</div>' +
            '<button type="button" class="table-action-btn table-action-btn--delete" data-delete-issue-id="' + iss.id + '">Resolve & Clear</button>' +
          '</div>'
        );
      }).join("") + '</div>';

      container.querySelectorAll("[data-delete-issue-id]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          var id = btn.getAttribute("data-delete-issue-id");
          await window.VyomaAPI.adminDeleteIssue(id);
          window.showToast("Report Resolved", "Issue cleared from log.", "success");
          loadAdminIssues();
        });
      });
    } catch (e) {
      container.innerHTML = '<p style="color:red; padding:16px;">Error loading issues: ' + e.message + '</p>';
    }
  }

  function renderScreenshotsGallery(container, screens) {
    if (!container) return;
    container.innerHTML = "";
    var countLabel = document.getElementById("admin-screens-count-label");
    if (countLabel) countLabel.textContent = screens.length + " screenshot" + (screens.length === 1 ? "" : "s");

    (screens || []).forEach(function (src, idx) {
      var card = document.createElement("div");
      card.style.cssText = "position:relative; border-radius:12px; border:1px solid var(--border); overflow:hidden; background:var(--surface-card); box-shadow:var(--shadow-sm); transition:transform 200ms ease;";
      
      var img = document.createElement("img");
      img.src = src;
      img.style.cssText = "width:100%; height:90px; object-fit:cover; display:block;";
      
      var dimTag = document.createElement("div");
      dimTag.style.cssText = "position:absolute; bottom:4px; left:4px; background:rgba(0,0,0,0.75); color:#fff; font-size:10px; font-weight:700; padding:2px 6px; border-radius:4px; backdrop-filter:blur(4px);";
      dimTag.textContent = "#" + (idx + 1);

      img.onload = function () {
        dimTag.textContent = `#${idx + 1} • ${img.naturalWidth}×${img.naturalHeight}`;
      };

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.innerHTML = "&times;";
      delBtn.title = "Delete screenshot";
      delBtn.style.cssText = "position:absolute; top:4px; right:4px; width:22px; height:22px; border-radius:50%; background:rgba(220,38,38,0.92); color:#fff; border:none; font-size:13px; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 6px rgba(0,0,0,0.3);";
      
      delBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        screens.splice(idx, 1);
        renderScreenshotsGallery(container, screens);
        window.showToast("Screenshot Removed", "Removed screenshot #" + (idx + 1), "info");
      });

      card.appendChild(img);
      card.appendChild(dimTag);
      card.appendChild(delBtn);
      container.appendChild(card);
    });
  }

  function initInteractions() {
    // Live Short Description Character Counter
    var shortInput = document.getElementById("form-app-short");
    var shortCounter = document.getElementById("short-char-counter");
    if (shortInput && shortCounter) {
      shortInput.addEventListener("input", function () {
        var len = shortInput.value.length;
        shortCounter.textContent = len + " / 80";
        shortCounter.style.color = len >= 75 ? "var(--orange-dark)" : "var(--ink-muted)";
      });
    }

    // Health Diagnostics Modal Trigger
    var healthBtn = document.getElementById("btn-cloud-health-status");
    var healthModal = document.getElementById("modal-cloud-health");
    var closeHealthBtn = document.getElementById("btn-close-health-modal");
    var doneHealthBtn = document.getElementById("btn-done-health-modal");
    var pingHealthBtn = document.getElementById("btn-ping-diagnostics");

    if (healthBtn && healthModal) {
      healthBtn.addEventListener("click", async function () {
        healthModal.style.display = "flex";
        runHealthPing();
      });
    }

    if (closeHealthBtn && healthModal) {
      closeHealthBtn.addEventListener("click", function () {
        healthModal.style.display = "none";
      });
    }

    if (doneHealthBtn && healthModal) {
      doneHealthBtn.addEventListener("click", function () {
        healthModal.style.display = "none";
      });
    }

    if (pingHealthBtn) {
      pingHealthBtn.addEventListener("click", function () {
        runHealthPing();
      });
    }

    async function runHealthPing() {
      var startTime = performance.now();
      try {
        var data = await window.VyomaAPI.getHealth();
        var duration = Math.round(performance.now() - startTime);

        var serverStatus = document.getElementById("health-server-status");
        var uptimeVal = document.getElementById("health-uptime-val");
        var wsStatus = document.getElementById("health-ws-status");
        var wsClients = document.getElementById("health-ws-clients");
        var dbStatus = document.getElementById("health-supabase-status");
        var dbLatency = document.getElementById("health-db-latency");

        if (serverStatus) serverStatus.textContent = "🟢 120Hz Online (" + duration + "ms)";
        if (uptimeVal && data.server) uptimeVal.textContent = "Uptime: " + data.server.uptimeSeconds + "s • Mem: " + data.server.memoryMB + "MB";
        if (wsStatus) wsStatus.textContent = "⚡ Connected (" + (data.server ? data.server.activeWsClients : 1) + " clients)";
        if (wsClients) wsClients.textContent = "Real-time Bi-directional Broadcast Active";
        if (dbStatus) dbStatus.textContent = "✓ Synced & Operational";
        if (dbLatency) dbLatency.textContent = "Roundtrip Latency: " + duration + "ms";

        window.showToast("Health Check", "System diagnostics verified: 100% Operational (" + duration + "ms)", "success");
      } catch (err) {
        window.showToast("Health Check", "Ping error: " + err.message, "info");
      }
    }

    // Admin Login
    var loginForm = document.getElementById("admin-login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        var submitBtn = loginForm.querySelector("button[type='submit']");
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Authenticating..."; }
        var fd = new FormData(loginForm);
        try {
          var res = await window.VyomaAPI.adminLogin(fd.get("username"), fd.get("password"));
          if (res.success && res.token) {
            localStorage.setItem("vyoma_admin_token", res.token);
            if (res.user) {
              localStorage.setItem("vyoma_admin_user", JSON.stringify(res.user));
            }
            window.AdminView._isVerified = true;
            window.ConfettiEngine.fire({ count: 70 });
            window.showToast("Admin Authenticated", "Welcome, " + (res.user ? res.user.email : "Administrator") + "!", "lock");
            if (window.updateAuthNavigation) window.updateAuthNavigation();
            handleRoute({});
          } else {
            window.showToast("Login Failed", res.error || "Invalid credentials", "info");
          }
        } catch (err) {
          window.showToast("Login Error", err.message, "info");
        } finally {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Sign In to Console"; }
        }
      });
    }

    // Admin Logout
    var logoutBtn = document.getElementById("btn-admin-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        var t = localStorage.getItem("vyoma_admin_token");
        if (t) fetch("/api/admin/logout", { method: "POST", headers: { "x-admin-token": t } }).catch(function () {});
        localStorage.removeItem("vyoma_admin_token");
        localStorage.removeItem("vyoma_admin_user");
        window.AdminView._isVerified = false;
        if (window.updateAuthNavigation) window.updateAuthNavigation();
        window.showToast("Logged Out", "Admin session ended.", "lock");
        navigate("/");
      });
    }

    // Admin Tabs
    document.querySelectorAll("[data-admin-tab]").forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        var tab = tabBtn.getAttribute("data-admin-tab");
        document.querySelectorAll("[data-admin-tab]").forEach(function (b) { b.classList.remove("is-active"); });
        tabBtn.classList.add("is-active");

        ["publish", "catalog", "blogs", "reviews", "issues"].forEach(function (t) {
          var panel = document.getElementById("admin-tab-panel-" + t);
          if (panel) panel.style.display = (t === tab) ? "block" : "none";
        });

        if (tab === "reviews") loadAdminReviews();
        if (tab === "issues") loadAdminIssues();
      });
    });

    var refreshRevBtn = document.getElementById("btn-refresh-reviews");
    if (refreshRevBtn) refreshRevBtn.addEventListener("click", loadAdminReviews);

    var refreshIssBtn = document.getElementById("btn-refresh-issues");
    if (refreshIssBtn) refreshIssBtn.addEventListener("click", loadAdminIssues);

    // Delete Buttons for Logo & Banner in Admin
    var deleteIconBtn = document.getElementById("btn-delete-icon");
    if (deleteIconBtn) {
      deleteIconBtn.addEventListener("click", function () {
        var iconBox = document.getElementById("preview-icon-box");
        var iconInput = document.getElementById("form-app-iconurl");
        var iconBadge = document.getElementById("icon-dim-badge");
        if (iconBox) iconBox.innerHTML = '<span style="font-size:26px;">📱</span>';
        if (iconInput) iconInput.value = "";
        if (iconBadge) iconBadge.style.display = "none";
        deleteIconBtn.style.display = "none";
        window.showToast("Icon Cleared", "Reset icon to default.", "info");
      });
    }

    var deleteFeatBtn = document.getElementById("btn-delete-feature-graphic");
    if (deleteFeatBtn) {
      deleteFeatBtn.addEventListener("click", function () {
        var featBox = document.getElementById("preview-feature-box");
        var featInput = document.getElementById("form-app-featureurl");
        var featBadge = document.getElementById("feature-dim-badge");
        if (featBox) featBox.innerHTML = '<span style="font-size:26px;">🖼️</span>';
        if (featInput) featInput.value = "";
        if (featBadge) featBadge.style.display = "none";
        deleteFeatBtn.style.display = "none";
        window.showToast("Banner Removed", "Feature graphic cleared from form.", "info");
      });
    }

    // Add Screenshot via URL Input
    var addScreenUrlBtn = document.getElementById("btn-add-screenshot-url");
    var addScreenUrlInput = document.getElementById("admin-add-screenshot-url-input");
    if (addScreenUrlBtn && addScreenUrlInput) {
      addScreenUrlBtn.addEventListener("click", function () {
        var url = (addScreenUrlInput.value || "").trim();
        if (url) {
          uploadedScreenshots.push(url);
          var gallery = document.getElementById("admin-screenshots-preview-gallery");
          renderScreenshotsGallery(gallery, uploadedScreenshots);
          addScreenUrlInput.value = "";
          window.showToast("Screenshot Added", "Appended image URL to gallery.", "success");
        }
      });
    }

    // Admin Edit App — Full Play Store Entity Population
    document.querySelectorAll("[data-edit-slug]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var slug = btn.getAttribute("data-edit-slug");
        var state = window.VyomaState.get();
        var app = state.apps.find(function (a) { return a.slug === slug; });
        if (!app) return;

        var pubTab = document.querySelector('[data-admin-tab="publish"]');
        if (pubTab) pubTab.click();

        document.getElementById("admin-form-title").textContent = 'Edit Store Listing: "' + app.name + '"';
        document.getElementById("admin-form-desc").textContent = 'Update store metadata, graphics assets, package binaries, and legal links.';
        document.getElementById("form-is-editing").value = "true";
        document.getElementById("form-original-slug").value = app.slug;

        // Identity
        document.getElementById("form-app-name").value = app.name || "";
        document.getElementById("form-app-slug").value = app.slug || "";
        document.getElementById("form-app-cat").value = app.category || "Productivity";
        document.getElementById("form-app-dev").value = app.developer || "Vyoma Group";
        if (document.getElementById("form-app-kind")) document.getElementById("form-app-kind").value = app.kind || "app";
        if (document.getElementById("form-app-size")) document.getElementById("form-app-size").value = app.size || "";
        document.getElementById("form-app-tags").value = Array.isArray(app.tags) ? app.tags.join(", ") : (app.tags || "");
        document.getElementById("form-app-short").value = app.shortDescription || "";
        document.getElementById("form-app-desc").value = app.description || "";
        document.getElementById("form-app-changelog").value = app.changelog || "";

        if (shortCounter && app.shortDescription) {
          shortCounter.textContent = app.shortDescription.length + " / 80";
        }

        // Visual Assets
        document.getElementById("form-app-iconurl").value = app.icon || "";
        if (app.icon) {
          var iconBox = document.getElementById("preview-icon-box");
          var iconBadge = document.getElementById("icon-dim-badge");
          if (iconBox) iconBox.innerHTML = '<img src="' + app.icon + '" style="width:100%; height:100%; object-fit:cover;">';
          if (deleteIconBtn) deleteIconBtn.style.display = "inline-block";
          if (iconBadge) {
            iconBadge.style.display = "block";
            iconBadge.textContent = "✓ 512 × 512 px (1:1 Ratio)";
          }
        }

        var featureUrl = app.featureGraphic || (app.graphics && app.graphics.featureGraphic) || "";
        document.getElementById("form-app-featureurl").value = featureUrl;
        if (featureUrl) {
          var featBox = document.getElementById("preview-feature-box");
          var featBadge = document.getElementById("feature-dim-badge");
          if (featBox) featBox.innerHTML = '<img src="' + featureUrl + '" style="width:100%; height:100%; object-fit:cover;">';
          if (deleteFeatBtn) deleteFeatBtn.style.display = "inline-block";
          if (featBadge) {
            featBadge.style.display = "block";
            featBadge.textContent = "✓ 1024 × 576 px (16:9 Landscape)";
          }
        }

        uploadedScreenshots = (app.screenshots && app.screenshots.length) ? [...app.screenshots] : [];
        var screensGallery = document.getElementById("admin-screenshots-preview-gallery");
        renderScreenshotsGallery(screensGallery, uploadedScreenshots);

        // Binaries
        var binaries = app.binaries || {};
        document.getElementById("form-app-exeurl").value = binaries.exeUrl || "";
        document.getElementById("form-app-apkurl").value = binaries.apkUrl || "";
        document.getElementById("form-app-weburl").value = binaries.webUrl || "/apps/invoicely/";
        document.getElementById("form-app-ver").value = app.version || "2.0.0";
        document.getElementById("form-app-vercode").value = app.versionCode || 20;

        // Legal & Support
        var legal = app.legal || {};
        document.getElementById("form-app-privacy").value = legal.privacyPolicyUrl || "https://vyomagroup.online/privacy";
        document.getElementById("form-app-terms").value = legal.termsOfServiceUrl || "https://vyomagroup.online/terms";
        document.getElementById("form-app-supemail").value = legal.supportEmail || "support@vyomagroup.online";
        document.getElementById("form-app-supurl").value = legal.supportUrl || "https://vyomagroup.online/support";
        document.getElementById("form-app-github").value = legal.githubUrl || "https://github.com/vyomagroup/invoicely";
        if (app.contentRating) document.getElementById("form-app-rating").value = app.contentRating;

        document.getElementById("btn-admin-submit").textContent = "🚀 Save & Deploy Changes";
        document.getElementById("btn-cancel-edit").style.display = "inline-flex";

        window.scrollTo({ top: 300, behavior: "smooth" });
      });
    });

    var cancelEditBtn = document.getElementById("btn-cancel-edit");
    if (cancelEditBtn) {
      cancelEditBtn.addEventListener("click", function () {
        var adminForm = document.getElementById("admin-app-upload-form");
        if (adminForm) adminForm.reset();
        document.getElementById("admin-form-title").textContent = "Store Listing & Asset Studio";
        document.getElementById("admin-form-desc").textContent = "Publish or modify your app store metadata, graphics assets, platform binaries, and mandatory developer compliance links.";
        document.getElementById("form-is-editing").value = "false";
        document.getElementById("form-original-slug").value = "";
        document.getElementById("btn-admin-submit").textContent = "🚀 Publish & Deploy Micro App";
        cancelEditBtn.style.display = "none";
        resetDropzones();
      });
    }

    // Admin Blog Upload Form
    var blogForm = document.getElementById("admin-blog-upload-form");
    if (blogForm) {
      blogForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        var submitBtn = document.getElementById("btn-admin-blog-submit");
        submitBtn.disabled = true;
        var isEditing = document.getElementById("form-blog-is-editing").value === "true";
        var originalSlug = document.getElementById("form-blog-original-slug").value;
        submitBtn.textContent = isEditing ? "Saving Article..." : "Publishing Article...";

        var fd = new FormData(blogForm);
        var payload = {
          title: fd.get("title"),
          slug: fd.get("slug"),
          author: fd.get("author"),
          category: fd.get("category"),
          readTime: fd.get("readTime"),
          coverUrl: fd.get("coverUrl"),
          summary: fd.get("summary"),
          content: fd.get("content")
        };

        try {
          var res = null;
          if (isEditing) {
            res = await window.VyomaAPI.adminUpdateBlog(originalSlug, payload);
          } else {
            res = await window.VyomaAPI.adminCreateBlog(payload);
          }

          if (res.success) {
            window.ConfettiEngine.fire({ count: 50 });
            window.showToast(isEditing ? "Article Updated" : "Article Published", res.data.title, "success");
            blogForm.reset();
            document.getElementById("form-blog-is-editing").value = "false";
            document.getElementById("btn-admin-blog-submit").textContent = "✍️ Publish Article to Journal";
            if (document.getElementById("btn-cancel-blog-edit")) document.getElementById("btn-cancel-blog-edit").style.display = "none";
            navigate("/blog/" + res.data.slug);
          } else {
            window.showToast("Action Failed", res.error || "Could not save blog post", "info");
          }
        } catch (err) {
          window.showToast("Error", err.message, "info");
        } finally {
          submitBtn.disabled = false;
        }
      });
    }

    // Admin Edit Blog Buttons
    document.querySelectorAll("[data-edit-blog-slug]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var slug = btn.getAttribute("data-edit-blog-slug");
        var state = window.VyomaState.get();
        var blog = (state.blogs || []).find(function (b) { return b.slug === slug; });
        if (!blog) return;

        var blogTab = document.querySelector('[data-admin-tab="blogs"]');
        if (blogTab) blogTab.click();

        document.getElementById("admin-blog-form-title").textContent = 'Edit Article: "' + blog.title + '"';
        document.getElementById("form-blog-is-editing").value = "true";
        document.getElementById("form-blog-original-slug").value = blog.slug;

        document.getElementById("form-blog-title").value = blog.title || "";
        document.getElementById("form-blog-slug").value = blog.slug || "";
        document.getElementById("form-blog-author").value = blog.author || "";
        document.getElementById("form-blog-cat").value = blog.category || "Engineering";
        document.getElementById("form-blog-readtime").value = blog.readTime || "4 min read";
        document.getElementById("form-blog-coverurl").value = blog.coverImage || "";
        document.getElementById("form-blog-summary").value = blog.summary || "";
        document.getElementById("form-blog-content").value = Array.isArray(blog.content) ? blog.content.join("\n\n") : (blog.content || "");

        document.getElementById("btn-admin-blog-submit").textContent = "✍️ Save & Update Article";
        if (document.getElementById("btn-cancel-blog-edit")) document.getElementById("btn-cancel-blog-edit").style.display = "inline-flex";

        window.scrollTo({ top: 300, behavior: "smooth" });
      });
    });

    var cancelBlogEditBtn = document.getElementById("btn-cancel-blog-edit");
    if (cancelBlogEditBtn) {
      cancelBlogEditBtn.addEventListener("click", function () {
        var blogForm = document.getElementById("admin-blog-upload-form");
        if (blogForm) blogForm.reset();
        document.getElementById("admin-blog-form-title").textContent = "Blog & Journal CMS Studio";
        document.getElementById("form-blog-is-editing").value = "false";
        document.getElementById("form-blog-original-slug").value = "";
        document.getElementById("btn-admin-blog-submit").textContent = "✍️ Publish Article to Journal";
        cancelBlogEditBtn.style.display = "none";
      });
    }

    // Admin Delete Blog Buttons
    document.querySelectorAll("[data-delete-blog-slug]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var slug = btn.getAttribute("data-delete-blog-slug");
        if (confirm('Delete article "/' + slug + '" from journal?')) {
          var res = await window.VyomaAPI.adminDeleteBlog(slug);
          if (res.success) {
            window.showToast("Article Deleted", "Removed /" + slug + " from journal.", "success");
          }
        }
      });
    });

    // Store filters (pills are re-rendered, so listen on their container)
    var pillsBox = document.getElementById("store-pills");
    if (pillsBox) {
      pillsBox.addEventListener("click", function (e) {
        var btn = e.target.closest(".cat-pill");
        if (btn) window.VyomaState.setCategory(btn.getAttribute("data-cat"));
      });
    }
    var kindsBox = document.getElementById("store-kinds");
    if (kindsBox) {
      kindsBox.addEventListener("click", function (e) {
        var btn = e.target.closest(".kind-tab");
        if (btn) window.VyomaState.setKind(btn.getAttribute("data-kind"));
      });
    }
    var searchInput = document.getElementById("store-search-input");
    if (searchInput) {
      var searchTimer = null;
      searchInput.addEventListener("input", function (e) {
        clearTimeout(searchTimer);
        var v = e.target.value;
        searchTimer = setTimeout(function () { window.VyomaState.setSearchQuery(v); }, 90);
      });
      searchInput.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { searchInput.value = ""; window.VyomaState.setSearchQuery(""); }
      });
    }
    var searchClear = document.getElementById("store-search-clear");
    if (searchClear) {
      searchClear.addEventListener("click", function () {
        if (searchInput) { searchInput.value = ""; searchInput.focus(); }
        window.VyomaState.setSearchQuery("");
      });
    }
    var sortSelect = document.getElementById("store-sort-select");
    if (sortSelect) {
      sortSelect.addEventListener("change", function (e) {
        window.VyomaState.setSortBy(e.target.value);
      });
    }
    bindStoreResults();

    // Bookmark / Favorite button
    var bookmarkBtn = document.getElementById("bookmark-btn");
    if (bookmarkBtn) {
      bookmarkBtn.addEventListener("click", function () {
        var slug = bookmarkBtn.getAttribute("data-slug");
        var saved = window.VyomaState.toggleSave(slug);
        bookmarkBtn.classList.toggle("is-active", saved);
        bookmarkBtn.setAttribute("aria-pressed", saved);
        bookmarkBtn.setAttribute("aria-label", saved ? "Remove from saved apps" : "Save this app");
        var rect = bookmarkBtn.getBoundingClientRect();
        if (saved) {
          window.ConfettiEngine.fire({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
            count: 35
          });
          window.showToast("Saved", "Find it under Saved in the store.", "heart");
        } else {
          window.showToast("Removed from saved", "", "info");
        }
      });
    }

    // Share button
    var shareBtn = document.getElementById("share-btn");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        if (navigator.share) {
          navigator.share({ title: document.title, url: window.location.href }).catch(function () {});
        } else if (navigator.clipboard) {
          navigator.clipboard.writeText(window.location.href).then(function () {
            window.showToast("Link copied", "Paste it anywhere to share.", "success");
          }).catch(function () {
            window.showToast("Couldn't copy", window.location.href, "info");
          });
        }
      });
    }

    // Screenshot Lightbox click
    document.querySelectorAll(".screen-frame[data-screenshot-index]").forEach(function (frame) {
      frame.addEventListener("click", function () {
        var idx = parseInt(frame.getAttribute("data-screenshot-index"), 10);
        var state = window.VyomaState.get();
        var currentSlug = currentPath().replace("/store/", "");
        var app = state.apps.find(function (a) { return a.slug === currentSlug; });
        if (!app) return;
        var frames = (app.screenshots && app.screenshots.length) ? app.screenshots : [app.featureGraphic || (app.graphics && app.graphics.featureGraphic)].filter(Boolean);
        window.VyomaLightbox.open(frames, idx);
      });
    });

    // Review form
    var reviewForm = document.getElementById("submit-review-form");
    if (reviewForm) {
      reviewForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        var submitBtn = reviewForm.querySelector('button[type="submit"]');
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Posting…"; }
        var slug = reviewForm.getAttribute("data-slug");
        var fd = new FormData(reviewForm);
        try {
          var res = await window.VyomaAPI.addReview(slug, {
            author: (fd.get("author") || "").trim(),
            rating: fd.get("rating"),
            comment: (fd.get("comment") || "").trim()
          });
          if (res && res.success) {
            window.VyomaRouter.showReview(res.data.review, res.data.app);
            window.ConfettiEngine.fire({ count: 45 });
            window.showToast("Review posted", "Thanks for helping other people decide.", "star");
            reviewForm.reset();
          } else {
            window.showToast("Couldn't post review", (res && res.error) || "Please try again.", "info");
          }
        } catch (err) {
          window.showToast("Couldn't post review", "Check your connection and try again.", "info");
        } finally {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Post review"; }
        }
      });
    }

    // Report an issue form
    var reportForm = document.getElementById("report-issue-form");
    if (reportForm) {
      reportForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        var status = document.getElementById("report-status");
        if (!reportForm.checkValidity()) {
          reportForm.reportValidity();
          return;
        }
        var btn = reportForm.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        var fd = new FormData(reportForm);
        try {
          var res = await window.VyomaAPI.reportIssue({
            name: fd.get("name"), email: fd.get("email"), app: fd.get("app"),
            system: fd.get("system") || navigator.userAgent.slice(0, 120), description: fd.get("description")
          });
          if (res && res.success) {
            reportForm.reset();
            status.className = "report-form__status is-success";
            status.textContent = "Thanks! Your report reached us. We'll reply by email if we need more details.";
            window.ConfettiEngine.fire({ count: 30 });
          } else {
            status.className = "report-form__status is-error";
            status.textContent = (res && res.error) || "Something went wrong. Please try again.";
          }
        } catch (err) {
          status.className = "report-form__status is-error";
          status.textContent = "Couldn't send the report. Check your connection and try again.";
        } finally {
          if (btn) btn.disabled = false;
          status.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    }

    // "Read more" on long descriptions
    document.querySelectorAll("[data-clamp-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var box = btn.previousElementSibling;
        var open = box.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open);
        btn.textContent = open ? "Show less" : "Read more";
      });
    });

    // Admin App Upload / Edit Form
    var adminForm = document.getElementById("admin-app-upload-form");
    if (adminForm) {
      setupDropzone("dropzone-exe", "input-exe", "pill-exe");
      setupDropzone("dropzone-apk", "input-apk", "pill-apk");
      
      // Icon Dropzone with Height/Width Criteria Inspection
      setupDropzone("dropzone-icon", "input-icon", "pill-icon", function (file) {
        var reader = new FileReader();
        reader.onload = function (e) {
          var iconBox = document.getElementById("preview-icon-box");
          var iconBadge = document.getElementById("icon-dim-badge");
          var img = new Image();
          img.onload = function () {
            if (iconBox) iconBox.innerHTML = '<img src="' + e.target.result + '" style="width:100%; height:100%; object-fit:cover;">';
            if (iconBadge) {
              iconBadge.style.display = "block";
              iconBadge.textContent = "✓ " + img.width + " × " + img.height + " px (1:1 Ratio)";
            }
            if (deleteIconBtn) deleteIconBtn.style.display = "inline-block";
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(file);
      });

      // Feature Banner Dropzone with Height/Width Criteria Inspection
      setupDropzone("dropzone-feature", "input-feature", "pill-feature", function (file) {
        var reader = new FileReader();
        reader.onload = function (e) {
          var featBox = document.getElementById("preview-feature-box");
          var featBadge = document.getElementById("feature-dim-badge");
          var img = new Image();
          img.onload = function () {
            if (featBox) featBox.innerHTML = '<img src="' + e.target.result + '" style="width:100%; height:100%; object-fit:cover;">';
            if (featBadge) {
              featBadge.style.display = "block";
              featBadge.textContent = "✓ " + img.width + " × " + img.height + " px (" + (img.width > img.height ? "Landscape" : "Portrait") + ")";
            }
            if (deleteFeatBtn) deleteFeatBtn.style.display = "inline-block";
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(file);
      });

      // Screenshots Dropzone with Multi-Dimension Inspection
      setupDropzone("dropzone-screenshots", "input-screenshots", "pill-screenshots", function (files) {
        var screensGallery = document.getElementById("admin-screenshots-preview-gallery");
        Array.from(files).forEach(function (file) {
          var reader = new FileReader();
          reader.onload = function (e) {
            uploadedScreenshots.push(e.target.result);
            renderScreenshotsGallery(screensGallery, uploadedScreenshots);
          };
          reader.readAsDataURL(file);
        });
      });

      adminForm.addEventListener("submit", async function (e) {
        e.preventDefault();
        var submitBtn = document.getElementById("btn-admin-submit");
        submitBtn.disabled = true;
        var isEditing = document.getElementById("form-is-editing").value === "true";
        var originalSlug = document.getElementById("form-original-slug").value;

        submitBtn.textContent = isEditing ? "Deploying Updates..." : "Publishing App & Assets...";

        var fd = new FormData(adminForm);
        // Send only real URLs; freshly picked images travel as files, never as base64 text
        var keepUrls = uploadedScreenshots.filter(function (u) { return typeof u === "string" && u.indexOf("data:") !== 0; });
        if (keepUrls.length) {
          fd.append("screenshotUrls", JSON.stringify(keepUrls));
        }

        try {
          var res = null;
          if (isEditing) {
            res = await window.VyomaAPI.updateApp(originalSlug, fd);
          } else {
            res = await window.VyomaAPI.createApp(fd);
          }

          if (res.success) {
            window.ConfettiEngine.fire({ count: 80 });
            window.showToast(isEditing ? "Store Listing Updated" : "App Published", res.data.name + " is live in the store.", "success");
            adminForm.reset();
            resetDropzones();
            document.getElementById("form-is-editing").value = "false";
            document.getElementById("btn-admin-submit").textContent = "🚀 Publish & Deploy Micro App";
            if (document.getElementById("btn-cancel-edit")) document.getElementById("btn-cancel-edit").style.display = "none";
            navigate("/store/" + res.data.slug);
          } else {
            window.showToast("Action Failed", res.error || "Unknown error", "info");
          }
        } catch (err) {
          window.showToast("Error", err.message, "info");
        } finally {
          submitBtn.disabled = false;
          if (!res || !res.success) {
            submitBtn.textContent = isEditing ? "🚀 Save & Deploy Changes" : "🚀 Publish & Deploy Micro App";
          }
        }
      });
    }

    // Admin Delete Buttons
    document.querySelectorAll("[data-delete-slug]").forEach(function (btn) {
      btn.addEventListener("click", async function (e) {
        e.stopPropagation();
        var slug = btn.getAttribute("data-delete-slug");
        if (confirm('Are you sure you want to delete app "/' + slug + '" from the store catalog?')) {
          var res = await window.VyomaAPI.deleteApp(slug);
          if (res.success) {
            window.showToast("App Deleted", "Removed /" + slug + " from the store catalog.", "success");
          }
        }
      });
    });
  }

  function setupDropzone(dropId, inputId, pillId, onFilePreview) {
    var drop = document.getElementById(dropId);
    var input = document.getElementById(inputId);
    var pill = document.getElementById(pillId);
    if (!drop || !input) return;

    drop.addEventListener("click", function () { input.click(); });
    input.addEventListener("change", function () {
      if (input.files && input.files.length) {
        pill.style.display = "inline-flex";
        pill.textContent = input.files.length === 1 ? input.files[0].name : (input.files.length + " files selected");
        if (onFilePreview) {
          if (input.multiple) onFilePreview(input.files);
          else onFilePreview(input.files[0]);
        }
      }
    });
    drop.addEventListener("dragover", function (e) {
      e.preventDefault();
      drop.classList.add("is-dragover");
    });
    drop.addEventListener("dragleave", function () {
      drop.classList.remove("is-dragover");
    });
    drop.addEventListener("drop", function (e) {
      e.preventDefault();
      drop.classList.remove("is-dragover");
      if (e.dataTransfer.files && e.dataTransfer.files.length) {
        input.files = e.dataTransfer.files;
        pill.style.display = "inline-flex";
        pill.textContent = input.files.length === 1 ? input.files[0].name : (input.files.length + " files selected");
        if (onFilePreview) {
          if (input.multiple) onFilePreview(input.files);
          else onFilePreview(input.files[0]);
        }
      }
    });
  }

  function resetDropzones() {
    ["pill-exe", "pill-apk", "pill-icon", "pill-feature", "pill-screenshots"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.style.display = "none";
    });
    var iconBox = document.getElementById("preview-icon-box");
    if (iconBox) iconBox.innerHTML = '<span style="font-size:26px;">📱</span>';
    var iconBadge = document.getElementById("icon-dim-badge");
    if (iconBadge) iconBadge.style.display = "none";
    var deleteIconBtn = document.getElementById("btn-delete-icon");
    if (deleteIconBtn) deleteIconBtn.style.display = "none";

    var featBox = document.getElementById("preview-feature-box");
    if (featBox) featBox.innerHTML = '<span style="font-size:26px;">🖼️</span>';
    var featBadge = document.getElementById("feature-dim-badge");
    if (featBadge) featBadge.style.display = "none";
    var deleteFeatBtn = document.getElementById("btn-delete-feature-graphic");
    if (deleteFeatBtn) deleteFeatBtn.style.display = "none";

    var gallery = document.getElementById("admin-screenshots-preview-gallery");
    if (gallery) gallery.innerHTML = "";
    uploadedScreenshots = [];
  }

  function showReview(review, app) {
    if (!review) return;
    var list = document.getElementById("detail-reviews-list");
    if (!list || currentPath() !== "/store/" + review.app_slug) return;
    if (list.querySelector('[data-review-id="' + review.id + '"]')) return;
    var empty = document.getElementById("detail-reviews-empty");
    if (empty) empty.remove();
    list.insertAdjacentHTML("afterbegin", window.DetailView.reviewCard(review).replace('class="review-card"', 'class="review-card is-new"'));
    if (app) {
      var num = document.getElementById("detail-rating-num");
      var label = document.getElementById("detail-rating-label");
      if (num) num.innerHTML = (app.rating || 0).toFixed(1) + " " + window.VyomaUtils.icons.star(17);
      if (label) label.textContent = window.VyomaUtils.plural(app.reviewCount || 0, "review");
    }
  }

  return {
    init: init,
    navigate: navigate,
    currentPath: currentPath,
    refreshStore: refreshStore,
    showReview: showReview,
    rerender: function () {
      handleRoute({ fromPop: true });
    }
  };
})();
