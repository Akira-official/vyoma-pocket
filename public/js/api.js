/**
 * Vyoma Pocket — High-Speed REST API Client with Request Caching & Retry Resilience
 */
window.VyomaAPI = (function () {
  var cache = {};
  var pendingRequests = {};

  async function fetchWithRetry(url, options = {}, retries = 2, delay = 400) {
    try {
      var controller = new AbortController();
      var timeoutId = setTimeout(() => controller.abort(), options.timeout || 8000);
      options.signal = controller.signal;

      var res = await fetch(url, options);
      clearTimeout(timeoutId);
      if (!res.ok && retries > 0 && res.status >= 500) {
        await new Promise(r => setTimeout(r, delay));
        return fetchWithRetry(url, options, retries - 1, delay * 1.5);
      }
      return res;
    } catch (err) {
      if (retries > 0) {
        await new Promise(r => setTimeout(r, delay));
        return fetchWithRetry(url, options, retries - 1, delay * 1.5);
      }
      throw err;
    }
  }

  function invalidateCache(prefix) {
    Object.keys(cache).forEach(k => {
      if (!prefix || k.startsWith(prefix)) delete cache[k];
    });
  }

  function getAdminHeaders(extraHeaders) {
    var token = (typeof localStorage !== 'undefined' && localStorage.getItem('vyoma_admin_token')) || '';
    var headers = Object.assign({}, extraHeaders || {});
    if (token) {
      headers['x-admin-token'] = token;
    }
    return headers;
  }

  return {
    getApps: async function (params = {}) {
      var query = new URLSearchParams();
      if (params.category && params.category !== 'all') query.append('category', params.category);
      if (params.query) query.append('query', params.query);
      if (params.sort) query.append('sort', params.sort);

      var url = '/api/apps?' + query.toString();
      if (cache[url]) return cache[url];

      if (pendingRequests[url]) return pendingRequests[url];

      pendingRequests[url] = fetchWithRetry(url)
        .then(res => res.json())
        .then(json => {
          var data = json.data || [];
          cache[url] = data;
          delete pendingRequests[url];
          return data;
        })
        .catch(err => {
          delete pendingRequests[url];
          throw err;
        });

      return pendingRequests[url];
    },

    getAppBySlug: async function (slug) {
      var url = '/api/apps/' + encodeURIComponent(slug);
      if (cache[url]) return cache[url];

      var res = await fetchWithRetry(url);
      var json = await res.json();
      var data = json.data || null;
      if (data) cache[url] = data;
      return data;
    },

    createApp: async function (formData) {
      invalidateCache('/api/apps');
      var res = await fetchWithRetry('/api/apps', {
        method: 'POST',
        headers: getAdminHeaders(),
        body: formData
      });
      return await res.json();
    },

    updateApp: async function (slug, formDataOrJson) {
      invalidateCache('/api/apps');
      var isFormData = formDataOrJson instanceof FormData;
      var res = await fetchWithRetry('/api/apps/' + encodeURIComponent(slug), {
        method: 'PUT',
        headers: getAdminHeaders(isFormData ? {} : { 'Content-Type': 'application/json' }),
        body: isFormData ? formDataOrJson : JSON.stringify(formDataOrJson)
      });
      return await res.json();
    },

    deleteApp: async function (slug) {
      invalidateCache('/api/apps');
      var res = await fetchWithRetry('/api/apps/' + encodeURIComponent(slug), {
        method: 'DELETE',
        headers: getAdminHeaders()
      });
      return await res.json();
    },

    recordDownload: async function (slug) {
      invalidateCache('/api/stats');
      var res = await fetchWithRetry('/api/apps/' + encodeURIComponent(slug) + '/download', {
        method: 'POST'
      });
      return await res.json();
    },

    addReview: async function (slug, reviewData) {
      invalidateCache('/api/apps/' + encodeURIComponent(slug));
      invalidateCache('/api/stats');
      var res = await fetchWithRetry('/api/apps/' + encodeURIComponent(slug) + '/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reviewData)
      });
      return await res.json();
    },

    reportIssue: async function (reportData) {
      invalidateCache('/api/stats');
      var res = await fetchWithRetry('/api/report-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reportData)
      });
      return await res.json();
    },

    getStats: async function () {
      var url = '/api/stats';
      var res = await fetchWithRetry(url);
      var json = await res.json();
      return json.data || {};
    },

    // --- Admin API ---
    adminLogin: async function (username, password) {
      var res = await fetchWithRetry('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username, password: password })
      });
      return await res.json();
    },

    adminVerify: async function () {
      var token = (typeof localStorage !== 'undefined' && localStorage.getItem('vyoma_admin_token')) || '';
      if (!token) return { success: false, authenticated: false };
      try {
        var res = await fetchWithRetry('/api/admin/verify', {
          headers: getAdminHeaders()
        });
        if (res.ok) {
          return await res.json();
        }
        return { success: false, authenticated: false };
      } catch (e) {
        return { success: false, authenticated: false };
      }
    },

    adminGetReviews: async function () {
      var res = await fetchWithRetry('/api/admin/reviews', {
        headers: getAdminHeaders()
      });
      var json = await res.json();
      return json.data || [];
    },

    adminDeleteReview: async function (id) {
      invalidateCache();
      var res = await fetchWithRetry('/api/admin/reviews/' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: getAdminHeaders()
      });
      return await res.json();
    },

    adminGetIssues: async function () {
      var res = await fetchWithRetry('/api/admin/issues', {
        headers: getAdminHeaders()
      });
      var json = await res.json();
      return json.data || [];
    },

    adminDeleteIssue: async function (id) {
      invalidateCache();
      var res = await fetchWithRetry('/api/admin/issues/' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: getAdminHeaders()
      });
      return await res.json();
    },

    // --- Blog API Methods ---
    getBlogs: async function () {
      var url = '/api/blogs';
      if (cache[url]) return cache[url];
      var res = await fetchWithRetry(url);
      var json = await res.json();
      var data = json.data || [];
      cache[url] = data;
      return data;
    },

    getBlogBySlug: async function (slug) {
      var url = '/api/blogs/' + encodeURIComponent(slug);
      if (cache[url]) return cache[url];
      var res = await fetchWithRetry(url);
      var json = await res.json();
      var data = json.data || null;
      if (data) cache[url] = data;
      return data;
    },

    adminCreateBlog: async function (formData) {
      invalidateCache('/api/blogs');
      var res = await fetchWithRetry('/api/blogs', {
        method: 'POST',
        headers: getAdminHeaders(),
        body: formData
      });
      return await res.json();
    },

    adminUpdateBlog: async function (slug, formDataOrJson) {
      invalidateCache('/api/blogs');
      var isFormData = formDataOrJson instanceof FormData;
      var res = await fetchWithRetry('/api/blogs/' + encodeURIComponent(slug), {
        method: 'PUT',
        headers: getAdminHeaders(isFormData ? {} : { 'Content-Type': 'application/json' }),
        body: isFormData ? formDataOrJson : JSON.stringify(formDataOrJson)
      });
      return await res.json();
    },

    adminDeleteBlog: async function (slug) {
      invalidateCache('/api/blogs');
      var res = await fetchWithRetry('/api/blogs/' + encodeURIComponent(slug), {
        method: 'DELETE',
        headers: getAdminHeaders()
      });
      return await res.json();
    },

    getHealth: async function () {
      var res = await fetchWithRetry('/api/health');
      return await res.json();
    },

    clearCache: function() {
      cache = {};
    }
  };
})();
