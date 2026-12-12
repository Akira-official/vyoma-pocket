# Vyoma Pocket

> **Small Apps. Big Impact.** — A modular, high-performance micro apps store powered by Node.js, WebSockets, separated Mobile & Desktop design systems, and an interactive Admin Management Console.

---

## 🌟 Key Architecture & Features

### 1. 📁 Modular Clean File Structure
- **Separate Mobile & Desktop UI**:
  - `public/css/mobile.css`: Mobile-first touch responsiveness, bottom quick-bar, snap carousels, swipe gestures.
  - `public/css/desktop.css`: Rich multi-column layouts, 3D card tilt & spotlight hover effects.
- **Componentized Styles & Scripts**:
  - `public/css/components/`: Modular styles for header, hero, store, app details, admin, blog, social, and footer.
  - `public/js/`: Clean SPA architecture with Router, State store, REST API client, WebSocket client, Mascot engine, Lightbox, and modular View components.
- **Unified Single HTML Shell**:
  - `public/index.html`: Clean HTML document loading all modular assets.

---

### 2. 🛍️ Google Play Store / App Store Experience
- **Live Search & Discovery**: Instant debounced search (`/` hotkey), clear button, result counters.
- **Algorithmic Sorting**:
  - 🔥 **Trending Score**
  - ⭐ **Top Rated**
  - 📥 **Most Downloaded**
  - 🕒 **Recently Added**
- **Category Filter Tabs**: `All Apps`, `Productivity`, `Utility`, `Finance`, and `Favorites ❤️`.
- **Multi-Platform Binary Distribution**:
  - 💻 **Windows Desktop Executable (.exe)**
  - 🤖 **Android Package (.apk)**
  - 🌐 **Web App Live URL**
  - 🍎 **macOS Package**
- **Rating & Review System**: Interactive 5-star review submission with real-time rating recalculation.
- **Screenshot Gallery & Lightbox**: Full-screen modal with left/right navigation and keyboard arrow support.

---

### 3. ⚡ Real-Time WebSocket Engine (`ws://localhost:3000/ws`)
- **Instant Synchronization**: When an admin uploads/updates/deletes an app, all connected browser tabs update instantly without refreshing.
- **Live Download & Review Broadcasts**: Live updates when users download apps or post reviews.
- **Admin KPI Stream**: Real-time stats sync for total apps, downloads, reviews, and issue reports.

---

### 4. 🎛️ Play Store Admin Console (`#/admin`)
- **App Management**: Publish, edit, and delete micro apps.
- **Binary Upload Dropzones**: Direct file upload support for `.exe` (Desktop), `.apk` (Android), icons, and screenshots.
- **Metrics Dashboard**: Live counter cards for published apps, total downloads, reviews, and user reports.

---

### 5. 🗄️ Supabase-Ready Database Layer (`db/dbAdapter.js`)
- Uses local JSON persistence (`db/database.json`) by default.
- Implements a clean Repository Pattern with methods (`getAllApps`, `getAppBySlug`, `createApp`, `updateApp`, `deleteApp`, `incrementDownloads`, `addReview`, `saveIssueReport`, `getStats`).
- Easily switchable to **Supabase** by simply connecting the Supabase JS client in `db/dbAdapter.js`.

---

## Running it

```bash
npm install
cp .env.example .env
npm start            # http://localhost:3000, admin at /#/admin
```

Admin sign-in stays disabled until `ADMIN_PASSWORD` is set.

```bash
ADMIN_PASSWORD=any-local-value npm test
```

The tests write to `db/database.json`; restore it with `git checkout db`.

## Architecture

| Path | Role |
|---|---|
| `server.js` | Express API, WebSocket updates, admin sessions, rate limits |
| `db/dbAdapter.js` | Data access: local JSON by default, Supabase when configured |
| `lib/` | Server-rendered metadata and PWA support |
| `public/js/` | Router, state, API client and views, with no framework |
| `public/apps/` | The micro apps, each a standalone page |
| `scripts/` | Tests, link checks and seeding |

Known limitation: the optional Supabase `admin_users` table compares passwords as stored. Hash them before using that
path in production, or use `ADMIN_PASSWORD`.

## Author

Rudranshu Ray Chandra ([@Akira-official](https://github.com/Akira-official)), Vyoma Group.

## License

[MIT](LICENSE)
