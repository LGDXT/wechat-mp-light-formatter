# 公众号轻量排版助手（WeChat MP Light Formatter）

一款**开源、免费、轻量、无广告、随开随关**的微信公众号网页端（`mp.weixin.qq.com`）排版增强浏览器扩展（Chrome / Edge Manifest V3）。

## 核心特性

- **纯侧边抽屉 & 随开随关**：默认收起，关闭时对官方编辑器零视觉侵入；支持拖拽抽屉宽度（`320px–440px`）与隐藏右侧悬浮按钮（随时可通过浏览器右上角插件图标呼出）。
- **彻底样式隔离**：所有插件 UI 运行在独立 Shadow DOM + Tailwind CSS v3 中，不污染宿主编辑页样式。
- **三级稳健编辑器适配层（`EditorBridge`）**：
  1. 优先对接微信官方 `MAIN` world `window.__MP_Editor_JSAPI__`；
  2. 自动降级至合成 `ClipboardEvent('paste')`（带 `data-pm-slice="0 0 []"` 且等待选区同步），保留 `Ctrl+Z` 撤销与草稿保存；
  3. 极端改版时兜底写入系统剪贴板并提示手动粘贴。
- **19 款内置原创基础样式**：标题（8 款）、卡片与引用（6 款）、分割线与导读/文末引导（5 款），支持一键换主题色、圆角与底纹变体、选中即套壳。
- **5 类参数化 SVG 交互模板**：点击展开、左右滑动多图画廊、点击翻牌揭晓、纵向滑动容器、多 Tab 切换卡片；支持一键拾取当前正文微信图床图片（`mmbiz.qpic.cn`）、统一 `begin="touchstart; click"` 跨端触发与 `data-ignore-width` 豁免。
- **一键全文排版与效率工具**：
  - 全文排版（盘古之白自动跳过 URL 与代码块、清理空行、清除外部复制带入的 `font-family` 与杂乱底色、保护 SVG / 代码块 / 精排卡片）；
  - `375px` 手机视口 + 微信官方 `mp-darkmode` 深色模式模拟预览；
  - Markdown 粘贴转微信内联排版（`highlight.js` 内联高亮、`<pre>` 自动 `overflow-x: auto`、外链自动转文末脚注）；
  - 正文图片一键美化（保护微信原始 `data-src`、`data-ratio`、`data-w` 属性）；
  - 本地 HTML 样式剪藏与清洗器。
- **社区声明式 JSON 模板包与外部订阅源**：支持本地 `.json` 导入与独立扩展页（`options.html`）按域名最小化授权的外部 HTTPS 订阅源；强制 `zod` Schema 校验 + `DOMPurify` SMIL 白名单与 `attributeName` 安全钩子。

## 最小化权限与隐私承诺

- `permissions`: `["storage"]`（纯本地存储，零后端服务器、零账号登录）
- `host_permissions`: `["https://mp.weixin.qq.com/*"]`
- `optional_host_permissions`: `["https://*/*"]`（仅在用户主动添加外部 HTTPS 模板订阅源时，在独立扩展设置页按目标域名申请）

## 本地开发与加载安装

### 1. 安装依赖与构建

```bash
npm install
npm run build        # 构建 Chrome MV3 扩展至 .output/chrome-mv3
npm run build:edge   # 构建 Edge MV3 扩展至 .output/edge-mv3
```

### 2. 在 Chrome / Edge 中加载

1. 打开 `chrome://extensions/`（Edge 打开 `edge://extensions/`）。
2. 开启右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择本项目生成的 `.output/chrome-mv3` 目录。
4. 打开微信公众号后台（`https://mp.weixin.qq.com/`）进入图文编辑页即可使用。

### 3. 测试与合规校验

```bash
npm run typecheck         # TypeScript 严格模式类型检查
npm test                  # 运行 Vitest 单元测试（Phase 1–3）
npm run verify:templates  # 校验全部内置样式与 SVG 模板的微信结构合规性
```

## 目录结构

```text
src/
├── entrypoints/
│   ├── background.ts         # Service Worker（图标切换抽屉、受控 HTTPS 模板包拉取）
│   ├── content.ts            # ISOLATED world 入口，挂载 Shadow DOM UI
│   ├── main-world-bridge.content.ts  # MAIN world 桥接脚本（封装 window.__MP_Editor_JSAPI__）
│   └── options/              # 独立扩展设置页（处理 optional_host_permissions 域名授权）
├── editor-bridge/            # 微信编辑器三级适配层与选区安全包裹
├── templates/
│   ├── registry.ts           # 统一模板注册中心（内置 + 社区包 + 本地收藏）
│   ├── packLoader.ts         # 社区 JSON 模板包校验、安全渲染与 {{#each}} 展开
│   ├── styles/               # 19 款原创内置样式组件
│   └── svg/                  # 5 类原创参数化 SVG 交互模板
├── formatters/               # 全文排版、清格式、换主题色、Markdown 转换、图片美化
├── storage/                  # chrome.storage.local 封装 + zod Schema 校验 + JSON 导入导出
├── ui/                       # Shadow DOM React + Tailwind v3 抽屉界面
└── utils/                    # 颜色工具、DOMPurify SMIL 安全清洗与微信合规校验
```

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源。欢迎通过编写社区 JSON 模板包参与共建，详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。
