/**
 * Vyoma Pocket — High-Resilience WebSocket Real-Time Client with Heartbeat & Backoff
 * Includes HTTP Long-Polling Fallback if WebSockets are temporarily blocked by a CDN/Proxy.
 */
window.VyomaWS = (function () {
  var socket = null;
  var reconnectTimer = null;
  var pingTimer = null;
  var fallbackPollTimer = null;
  var listeners = {};
  var isConnected = false;
  var reconnectAttempts = 0;

  function startFallbackPolling() {
    if (fallbackPollTimer) return;
    fallbackPollTimer = setInterval(async function () {
      if (isConnected) {
        clearInterval(fallbackPollTimer);
        fallbackPollTimer = null;
        return;
      }
      try {
        if (window.VyomaAPI) {
          var stats = await window.VyomaAPI.getStats();
          if (stats) emit("STATS_UPDATED", stats);
        }
      } catch (e) {}
    }, 30000);
  }

  function stopFallbackPolling() {
    if (fallbackPollTimer) {
      clearInterval(fallbackPollTimer);
      fallbackPollTimer = null;
    }
  }

  function connect() {
    clearTimeout(reconnectTimer);
    clearInterval(pingTimer);

    try {
      socket = new WebSocket(window.VYOMA_CONFIG.WS_URL);

      socket.onopen = function () {
        isConnected = true;
        reconnectAttempts = 0;
        stopFallbackPolling();
        emit("connection_status", { connected: true });

        // Start heartbeat ping
        pingTimer = setInterval(function () {
          if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: "PING" }));
          }
        }, 20000);
      };

      socket.onmessage = function (event) {
        try {
          var data = JSON.parse(event.data);
          if (data.type === "PONG") return; // Heartbeat response
          emit(data.type, data.payload);
        } catch (e) {}
      };

      socket.onclose = function () {
        isConnected = false;
        clearInterval(pingTimer);
        emit("connection_status", { connected: false });

        reconnectAttempts++;
        if (reconnectAttempts >= 2) {
          startFallbackPolling();
        }

        var delay = Math.min(10000, 1000 * Math.pow(1.5, reconnectAttempts));
        reconnectTimer = setTimeout(connect, delay);
      };

      socket.onerror = function () {
        if (socket) socket.close();
      };
    } catch (e) {
      isConnected = false;
      emit("connection_status", { connected: false });
      reconnectAttempts++;
      if (reconnectAttempts >= 2) {
        startFallbackPolling();
      }
      var delay = Math.min(10000, 1000 * Math.pow(1.5, reconnectAttempts));
      reconnectTimer = setTimeout(connect, delay);
    }
  }

  function emit(type, payload) {
    if (listeners[type]) {
      listeners[type].forEach(function (cb) { cb(payload); });
    }
    if (listeners["*"]) {
      listeners["*"].forEach(function (cb) { cb(type, payload); });
    }
  }

  return {
    init: function () {
      connect();
    },
    on: function (type, callback) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(callback);
    },
    send: function (type, payload) {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: type, payload: payload }));
      }
    },
    isConnected: function () {
      return isConnected;
    }
  };
})();
