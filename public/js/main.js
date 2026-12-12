/**
 * Vyoma Pocket — app bootstrap, toasts, navigation chrome and live (WebSocket) updates
 */
(function () {
  var U = window.VyomaUtils;

  var TOAST_ICONS = {
    info: U.icons.target(20),
    success: U.icons.check(20),
    star: U.icons.star(20),
    download: U.icons.download(20),
    lock: U.icons.lock(20),
    zap: U.icons.bolt(20),
    heart: '<span style="color:var(--accent-hi); display:flex;">' + U.icons.heart(20) + '</span>'
  };

  var toastTimer = null;
  window.showToast = function (title, msg, iconType) {
    var toast = document.getElementById("cs-toast");
    if (!toast) return;
    document.getElementById("cs-toast-title").textContent = title || "";
    document.getElementById("cs-toast-msg").textContent = msg || "";
    document.getElementById("cs-toast-icon").innerHTML = TOAST_ICONS[iconType] || TOAST_ICONS.info;
    toast.classList.remove("is-visible");
    void toast.offsetWidth;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("is-visible"); }, 3800);
  };

  var toastClose = document.getElementById("cs-toast-close");
  if (toastClose) {
    toastClose.addEventListener("click", function () {
      document.getElementById("cs-toast").classList.remove("is-visible");
    });
  }

  function path() { return window.VyomaRouter.currentPath(); }

  function updateLiveIndicator(connected, userCount) {
    var pill = document.getElementById("header-live-pill");
    var text = document.getElementById("header-live-text");
    if (!pill || !text) return;
    pill.classList.toggle("is-offline", !connected);
    if (connected) {
      var count = userCount || 1;
      text.textContent = count > 1 ? count + " here now" : "Live";
      pill.title = count > 1 ? count + " people are browsing right now" : "Live updates are on";
    } else {
      text.textContent = "Offline";
      pill.title = "Reconnecting for live updates";
    }
  }

  window.updateAuthNavigation = function () {
    var isAuth = window.AdminView && window.AdminView.isAuthenticated();
    var navAdmin = document.getElementById("nav-admin-link");
    var accountText = document.getElementById("nav-account-text");
    var mobileText = document.getElementById("mobile-account-text");
    if (navAdmin) navAdmin.hidden = !isAuth;
    if (accountText) accountText.textContent = isAuth ? "Console" : "Sign in";
    if (mobileText) mobileText.textContent = isAuth ? "Console" : "Account";
  };

  // Header shadow + hide the mobile bar while scrolling down, show it when scrolling up
  var lastY = window.scrollY;
  var scrollScheduled = false;
  window.addEventListener("scroll", function () {
    if (scrollScheduled) return;
    scrollScheduled = true;
    requestAnimationFrame(function () {
      var y = window.scrollY;
      var header = document.querySelector(".site-header");
      if (header) header.classList.toggle("is-scrolled", y > 12);
      var bar = document.querySelector(".mobile-nav");
      if (bar) bar.classList.toggle("is-hidden", y > lastY + 4 && y > 240);
      if (y < lastY - 4 || y < 240) { if (bar) bar.classList.remove("is-hidden"); }
      lastY = y;
      scrollScheduled = false;
    });
  }, { passive: true });

  // Carousel arrows (screenshots, editor's choice): scroll by roughly one view
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-carousel-prev], [data-carousel-next]");
    if (!btn) return;
    var track = btn.closest("[data-carousel]").querySelector(".carousel__track");
    if (!track) return;
    var dir = btn.hasAttribute("data-carousel-next") ? 1 : -1;
    track.scrollBy({ left: dir * Math.max(240, track.clientWidth * 0.8), behavior: "smooth" });
  });

  // "/" focuses store search from anywhere
  window.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (document.activeElement && document.activeElement.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (document.activeElement && document.activeElement.isContentEditable)) return;
    e.preventDefault();
    if (path() !== "/store") window.VyomaRouter.navigate("/store");
    var input = document.getElementById("store-search-input");
    if (input) { input.focus(); input.select(); }
  });

  function rerenderIf(test) {
    if (test(path())) window.VyomaRouter.rerender();
  }
  var isCatalogPage = function (p) { return p === "/" || p === "/store" || p.indexOf("/store/") === 0 || p === "/admin"; };
  var isBlogPage = function (p) { return p === "/blog" || p.indexOf("/blog/") === 0 || p === "/admin"; };

  function setupWebSocketSync() {
    var WS = window.VyomaWS;
    WS.on("connection_status", function (s) { updateLiveIndicator(s.connected, 1); });
    WS.on("CONNECTED", function (payload) {
      updateLiveIndicator(true, payload.activeUsers || 1);
      if (payload.stats) { window.VyomaState.setStats(payload.stats); updateAdminCounters(payload.stats); }
    });
    WS.on("ACTIVE_USERS", function (payload) { updateLiveIndicator(true, payload.count); });

    WS.on("APP_CREATED", function (app) {
      window.VyomaState.updateAppInState(app);
      window.showToast("New on the shelf", U.splitName(app.name).title + " just arrived in the store.", "success");
      rerenderIf(function (p) { return p === "/" || p === "/admin"; });
    });
    WS.on("APP_UPDATED", function (app) {
      window.VyomaState.updateAppInState(app);
      rerenderIf(function (p) { return p === "/" || p === "/admin" || p === "/store/" + app.slug; });
    });
    WS.on("APP_DELETED", function (payload) {
      window.VyomaState.removeAppFromState(payload.slug);
      rerenderIf(isCatalogPage);
    });
    WS.on("BLOG_CREATED", function (blog) {
      window.VyomaState.updateBlogInState(blog);
      window.showToast("New blog entry", U.decodeEntities(blog.title), "success");
      rerenderIf(function (p) { return p === "/blog" || p === "/admin"; });
    });
    WS.on("BLOG_UPDATED", function (blog) {
      window.VyomaState.updateBlogInState(blog);
      rerenderIf(isBlogPage);
    });
    WS.on("BLOG_DELETED", function (payload) {
      window.VyomaState.removeBlogFromState(payload.slug);
      rerenderIf(isBlogPage);
    });

    WS.on("DOWNLOAD_INCREMENTED", function (payload) {
      var app = window.VyomaState.get().apps.find(function (a) { return a.slug === payload.slug; });
      if (app) {
        app.downloadCount = payload.downloadCount;
        app.downloads = payload.downloads;
        app.trendingScore = payload.trendingScore;
      }
      document.querySelectorAll('[data-live-installs="' + payload.slug + '"]').forEach(function (el) {
        el.textContent = U.plural(payload.downloadCount || 0, "install");
      });
      document.querySelectorAll('[data-live-installs-num="' + payload.slug + '"]').forEach(function (el) {
        el.textContent = (payload.downloadCount || 0).toLocaleString("en-IN");
        el.animate && el.animate([{ transform: "scale(1.15)" }, { transform: "none" }], { duration: 400, easing: "ease-out" });
      });
    });

    WS.on("REVIEW_ADDED", function (payload) {
      var app = window.VyomaState.get().apps.find(function (a) { return a.slug === payload.slug; });
      if (app) {
        app.rating = payload.app.rating;
        app.reviewCount = payload.app.reviewCount;
        app.reviews = app.reviews || [];
        if (!app.reviews.some(function (r) { return r.id === payload.review.id; })) app.reviews.unshift(payload.review);
      }
      window.VyomaRouter.showReview(payload.review, payload.app);
    });

    WS.on("STATS_UPDATED", function (stats) {
      window.VyomaState.setStats(stats);
      updateAdminCounters(stats);
    });

    WS.init();
  }

  function updateAdminCounters(stats) {
    if (!stats) return;
    var map = { "admin-stat-apps": stats.totalApps, "admin-stat-downloads": (stats.totalDownloads || 0).toLocaleString(), "admin-stat-reviews": stats.totalReviews, "admin-stat-issues": stats.totalIssues };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = map[id];
    });
  }

  async function bootstrap() {
    window.VyomaPlatform.init();
    var boot = window.__VYOMA_BOOT__;
    if (boot && boot.apps) {
      window.VyomaState.setApps(boot.apps);
      window.VyomaState.setBlogs(boot.blogs || []);
      if (boot.stats) window.VyomaState.setStats(boot.stats);
    } else {
      try {
        var results = await Promise.all([window.VyomaAPI.getApps(), window.VyomaAPI.getBlogs(), window.VyomaAPI.getStats()]);
        window.VyomaState.setApps(results[0]);
        window.VyomaState.setBlogs(results[1]);
        window.VyomaState.setStats(results[2]);
      } catch (e) {
        console.warn("Catalog API unavailable:", e);
      }
    }

    // Store filters refresh only the results; admin re-renders on catalog changes
    var pending = false;
    window.VyomaState.subscribe(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        if (path() === "/store") window.VyomaRouter.refreshStore();
      });
    });

    window.VyomaState.refreshBadges();
    var year = document.getElementById("footer-year");
    if (year) year.textContent = new Date().getFullYear();

    if (window.VyomaTheme) window.VyomaTheme.init();
    window.VyomaLightbox.init();
    window.VyomaRouter.init();
    window.updateAuthNavigation();

    if (localStorage.getItem("vyoma_admin_token")) {
      window.VyomaAPI.adminVerify().then(function (res) {
        window.AdminView._isVerified = !!(res && res.authenticated);
        if (!window.AdminView._isVerified) {
          localStorage.removeItem("vyoma_admin_token");
          localStorage.removeItem("vyoma_admin_user");
        }
        window.updateAuthNavigation();
      }).catch(function () { window.updateAuthNavigation(); });
    }

    // Live updates start after first paint so they never slow the page down
    var startWs = function () { setupWebSocketSync(); };
    if ("requestIdleCallback" in window) requestIdleCallback(startWs, { timeout: 2500 });
    else setTimeout(startWs, 800);
  }

  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", bootstrap);
  else bootstrap();
})();
