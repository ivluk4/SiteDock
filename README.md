<div align="center">
  <img src="assets/images/icon.png" alt="SiteDock Logo" width="88" height="88" />
  <h1>SiteDock</h1>
  <p>
    <strong>A fast, local-first Android bookmark manager and launcher.</strong><br />
    Clean, offline-ready organization without accounts, cloud sync, or clutter.
  </p>
  <p>
    <img src="https://img.shields.io/badge/Platform-Android_(arm64--v8a)-3DDC84?style=flat-square&logo=android&logoColor=white" alt="Platform" />
    <img src="https://img.shields.io/badge/Storage-100%25_Local-10B981?style=flat-square" alt="Storage" />
    <img src="https://img.shields.io/badge/License-AGPL--3.0-blue?style=flat-square" alt="License" />
  </p>
  <p>
    <sub>Forked with respect from <a href="https://github.com/nonbili/Nori"><strong>Nori</strong></a> by <a href="https://github.com/nonbili"><strong>nonbili</strong></a> (AGPL-3.0).</sub>
  </p>
</div>

---

## Features

- **Unified Home Screen**: Instant search, sorting (newest, oldest, A–Z, Z–A), category filter chips, and a clean compact list — no extra gestures needed.
- **Categories & Notes**: Organize bookmarks into custom lists, reorder or hide lists, and attach personal notes.
- **Clean Start**: Starts completely empty by default with zero preloaded categories or sites.
- **100% Local & Private**: All bookmarks, history, and preferences stay on your device (MMKV storage). No login, no cloud sync, no telemetry.
- **Quick Share & History**: Save links directly from Android's share sheet and quickly revisit recently opened sites.
- **Import & Export**: Import/export bookmarks via standard Netscape HTML, plain text, or full JSON backup.
- **Appearance & Customization**: Light, Dark, and AMOLED themes, accent colors (including Android dynamic wallpaper colors), font size/family controls, **Iconsax** icons, and 10 popular languages.

## How It Works

- On Android, bookmarks open via **Chrome Custom Tabs** (`NoriBrowser`) or directly in your **system default browser** (configurable in Settings).

---

## Development & Build

### Prerequisites

- [Bun](https://bun.sh/) & Node.js LTS
- Android SDK & NDK (for native Android builds)

### Run locally

```sh
bun install
bun run start
```

### Build Android Release APK (`arm64-v8a`)

```sh
cd android
./gradlew assembleRelease
```

---

## Credits & License

- **Original Project**: [Nori](https://github.com/nonbili/Nori) created by **[nonbili](https://github.com/nonbili)** — huge thanks to the original author for building a clean, thoughtful open-source foundation.
- **Fork Changes**: See [FORK_CHANGELOG.md](FORK_CHANGELOG.md) for a full log of features added, modified, or removed in **SiteDock**.
- **License**: Distributed under the **GNU Affero General Public License v3.0 (AGPL-3.0)**. See [LICENSE](LICENSE) for details.
