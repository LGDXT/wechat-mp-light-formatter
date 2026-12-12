# Changelog

All notable changes to **WeChat MP Light Formatter (公众号轻量排版助手)** are documented here.

## [0.2.0] - Phase 2: Parametric SVG Interactive Engine & Dark Mode Preview

- Built `SvgInteractiveTemplate` engine with dynamic form rendering (`text`, `textarea`, `color`, `number`, `image`, `imageList`) and live interactive preview with animation reset.
- Added current-article WeChat image picker (`mmbiz.qpic.cn` scanner) with non-WeChat domain warnings.
- Authored 5 original declarative SVG interactive templates (click expand, horizontal swipe gallery, click flip/switch, vertical scroll container, multi-tab switch card) with `begin="touchstart; click"` and `data-ignore-width`.
- Added 375px mobile viewport preview modal integrating official `mp-darkmode` algorithm for WeChat dark mode simulation.
- Expanded Vitest unit tests and WeChat compliance verification to cover all SVG templates.

## [0.1.0] - Phase 1: Core Skeleton & Basic Formatting (MVP)

- Initialized WXT + React + TypeScript (`strict: true`) + Tailwind CSS v3 (Shadow DOM) extension architecture.
- Configured minimal Manifest V3 permissions (`storage`, `host_permissions: https://mp.weixin.qq.com/*`, `optional_host_permissions: https://*/*`).
- Implemented `EditorBridge` with `MAIN` world `window.__MP_Editor_JSAPI__` bridge, synthetic `ClipboardEvent('paste')` with `data-pm-slice="0 0 []"` fallback, clipboard fallback, and safe inline selection wrapping.
- Added 19 original built-in style templates (8 titles, 6 cards/quotes, 5 dividers/guides) supporting theme color, border radius, and surface tone variants.
- Built one-click full-article formatter (Pangu spacing, empty line cleanup, external style/font-family removal, SVG/code/card protection), one-click clear formatting, and theme color sync.
- Added `chrome.storage.local` persistence with `zod` schema validation and JSON export/import.
- Verified with Vitest unit tests, WeChat HTML/CSS compliance checks, and production build.
