/**
 * Vyoma Pocket — Global Configuration
 */
window.VYOMA_CONFIG = {
  API_BASE: '/api',
  WS_URL: (window.location.protocol === 'https:' ? 'wss://' : 'ws://') + window.location.host + '/ws',
  VYOMA_GROUP_URL: 'https://vyomagroup.online/',
  STORAGE_SAVED_KEY: 'vyoma_saved_apps',
  MASCOT_QUOTES: [
    "hey there! welcome to the shelf",
    "psst — Invoicely is free, and it works offline!",
    "small apps, big impact",
    "made with care in India",
    "tap me three times…",
    "no ads. no trackers. promise.",
    "your data stays on your device",
    "more apps are on the workbench!"
  ]
};
