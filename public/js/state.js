/**
 * Vyoma Pocket — Reactive State Store
 */
window.VyomaState = (function () {
  var state = {
    apps: [],
    blogs: [],
    categories: ["all", "productivity", "utility", "finance", "saved"],
    selectedCategory: "all",
    selectedKind: "all",
    searchQuery: "",
    sortBy: "trending",
    device: null,
    savedSlugs: [],
    stats: {
      totalApps: 0,
      totalDownloads: 0,
      totalReviews: 0,
      totalIssues: 0,
      totalBlogs: 0,
      categoryCounts: {}
    }
  };

  var listeners = [];

  function loadSaved() {
    try {
      var raw = localStorage.getItem(window.VYOMA_CONFIG.STORAGE_SAVED_KEY);
      state.savedSlugs = raw ? JSON.parse(raw) : [];
    } catch (e) {
      state.savedSlugs = [];
    }
  }

  function notify() {
    listeners.forEach(function (fn) { fn(state); });
    updateSavedBadge();
  }

  function updateSavedBadge() {
    var count = state.savedSlugs.length;
    document.querySelectorAll("[data-saved-badge]").forEach(function (badge) {
      badge.textContent = count;
      badge.hidden = count === 0;
    });
  }

  try { loadSaved(); } catch (e) {}

  return {
    get: function () {
      return state;
    },
    setApps: function (apps) {
      state.apps = apps;
      notify();
    },
    setBlogs: function (blogs) {
      state.blogs = blogs;
      notify();
    },
    updateBlogInState: function (blog) {
      var idx = state.blogs.findIndex(function (b) { return b.slug === blog.slug; });
      if (idx !== -1) {
        state.blogs[idx] = blog;
      } else {
        state.blogs.unshift(blog);
      }
      notify();
    },
    removeBlogFromState: function (slug) {
      state.blogs = state.blogs.filter(function (b) { return b.slug !== slug; });
      notify();
    },
    setDevice: function (device) {
      state.device = device;
    },
    refreshBadges: updateSavedBadge,
    setStats: function (stats) {
      state.stats = stats;
      notify();
    },
    setCategory: function (cat) {
      state.selectedCategory = cat;
      notify();
    },
    setKind: function (kind) {
      state.selectedKind = kind || "all";
      state.selectedCategory = "all";
      notify();
    },
    setSearchQuery: function (q) {
      state.searchQuery = q;
      notify();
    },
    setSortBy: function (sort) {
      state.sortBy = sort;
      notify();
    },
    isSaved: function (slug) {
      return state.savedSlugs.indexOf(slug) !== -1;
    },
    toggleSave: function (slug) {
      var idx = state.savedSlugs.indexOf(slug);
      var isSavedNow = false;
      if (idx === -1) {
        state.savedSlugs.push(slug);
        isSavedNow = true;
      } else {
        state.savedSlugs.splice(idx, 1);
        isSavedNow = false;
      }
      try {
        localStorage.setItem(window.VYOMA_CONFIG.STORAGE_SAVED_KEY, JSON.stringify(state.savedSlugs));
      } catch (e) {}
      notify();
      return isSavedNow;
    },
    subscribe: function (listener) {
      listeners.push(listener);
      return function () {
        listeners = listeners.filter(function (l) { return l !== listener; });
      };
    },
    updateAppInState: function (updatedApp) {
      var idx = state.apps.findIndex(function (a) { return a.slug === updatedApp.slug; });
      if (idx !== -1) {
        state.apps[idx] = updatedApp;
      } else {
        state.apps.unshift(updatedApp);
      }
      notify();
    },
    removeAppFromState: function (slug) {
      state.apps = state.apps.filter(function (a) { return a.slug !== slug; });
      notify();
    },
    getFilteredApps: function () {
      var apps = state.apps.slice();
      var cat = state.selectedCategory;
      var q = (state.searchQuery || "").trim().toLowerCase();
      var sort = state.sortBy || "trending";

      // Category filter
      if (cat && cat !== "all") {
        if (cat === "Saved" || cat === "saved") {
          apps = apps.filter(function (a) {
            return state.savedSlugs.indexOf(a.slug) !== -1;
          });
        } else {
          apps = apps.filter(function (a) {
            return (a.category || "").toLowerCase() === cat.toLowerCase();
          });
        }
      }

      // Search filter
      if (q) {
        apps = apps.filter(function (a) {
          var name = (a.name || "").toLowerCase();
          var desc = (a.shortDescription || a.description || "").toLowerCase();
          var category = (a.category || "").toLowerCase();
          return name.indexOf(q) !== -1 || desc.indexOf(q) !== -1 || category.indexOf(q) !== -1;
        });
      }

      // Sort
      if (sort === "trending") {
        apps.sort(function (a, b) { return (b.trendingScore || 0) - (a.trendingScore || 0); });
      } else if (sort === "rating") {
        apps.sort(function (a, b) { return (b.rating || 0) - (a.rating || 0); });
      } else if (sort === "downloads") {
        apps.sort(function (a, b) { return (b.downloadCount || 0) - (a.downloadCount || 0); });
      } else if (sort === "newest") {
        apps.sort(function (a, b) {
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        });
      }

      return apps;
    }
  };
})();
