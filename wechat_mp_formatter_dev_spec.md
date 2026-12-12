# 微信公众号轻量排版浏览器插件 — 开发规范文档（Agent 执行版）

> **文档用途**：本文档为面向 AI 编码 Agent（Cursor / Claude Code / Codex 等）的完整产品需求与技术架构规范（PRD + Tech Spec）。请严格按照本文档的架构约束、微信编辑器适配规范与分阶段里程碑推进开发。

## 1. 项目定位与核心原则

打造一款**开源、免费、轻量、无广告、随开随关**的微信公众号网页端（`mp.weixin.qq.com`）排版增强浏览器扩展，解决官方编辑器排版能力不足、商业插件（壹伴、秀米、135 等）臃肿且付费墙重的问题。

| 维度 | 核心设计约束 |
| :--- | :--- |
| 运行形态 | Chrome / Edge 浏览器扩展（Manifest V3），仅在 `https://mp.weixin.qq.com/*` 生效 |
| 界面形态 | **纯侧边抽屉模式**，默认收起；关闭时对原生编辑页零侵入、100% 还原官方界面 |
| 数据存储 | **纯本地存储**（`chrome.storage.local`），零后端服务器、零账号登录、支持 JSON 导入导出分享 |
| 样式生态 | 100% 原创开源模板（MIT 协议）+ **社区 JSON 模板包导入与外部订阅源机制**，方便社区持续共建与一键扩展 |
| 合规底线 | 所有插入内容必须为微信兼容的内联 HTML/CSS 或纯声明式 SVG，严禁 `<script>`、外部样式表及非白名单外链 |

## 2. 技术栈与项目目录架构

### 2.1 推荐技术栈
- **构建框架**：`WXT`（锁定选型；原生支持 Manifest V3、热更新、`createShadowRootUi` 以及 `world: 'MAIN'` 页面主世界桥接脚本）
- **前端框架**：`React 18 / 19 + TypeScript`（严格模式 `strict: true`）
- **样式隔离**：`Tailwind CSS v3` 注入至独立 **Shadow DOM**（强制要求，彻底防止插件样式污染公众号页面或被公众号全局 CSS 破坏；锁定 v3 以规避 Tailwind v4 强依赖 `@property` 在 Shadow Root 内不生效的浏览器规范限制）
- **深色模式模拟（Phase 2）**：`mp-darkmode`（复用微信官方开源的公众号深色模式转换算法库）
- **Markdown 解析（Phase 3）**：`markdown-it` + `highlight.js`（内联化编译，不依赖外部 CSS）
- **安全清洗与校验**：`DOMPurify`（配置定制化 SVG SMIL 白名单与 `attributeName` 安全钩子，用于清洗用户剪藏与社区 JSON 模板包）+ `zod`（用于本地配置与社区模板包的运行时 Schema 校验）
- **测试与合规校验**：`Vitest`（单元测试排版引擎、模板渲染函数与安全清洗规则）+ `verify-article-structure` CLI（`wechatjs/verify-article-structure-spec` 官方包，基于真实浏览器对导出的模板样例 HTML 做布局与结构合规回归测试）

### 2.2 最小化权限配置（`manifest.json`）
为确保开源项目可信度，默认安装严禁申请 `<all_urls>` 或无关权限：
- `permissions`：`["storage"]`
- `host_permissions`：`["https://mp.weixin.qq.com/*"]`
- `optional_host_permissions`：`["https://*/*"]`（仅在用户主动添加外部 JSON 模板订阅源时，通过**独立扩展页 `options.html` 或轻量授权弹窗页**内的同步用户手势调用 `chrome.permissions.request({ origins: ['https://<目标域名>/*'] })` 按具体域名最小化申请；注意 MV3 禁止在 Content Script 或异步消息回调中直接调用 `chrome.permissions.request()`）
- `action`：点击浏览器右上角插件图标向当前标签页发送消息，在图文编辑页切换侧边抽屉的开/关状态；若当前处于 `mp.weixin.qq.com` 非编辑页（如首页、草稿箱列表），则弹出轻量提示「请在图文编辑页使用」，避免点击无响应

### 2.3 推荐目录结构
```text
src/
├── entrypoints/
│   ├── background.ts         # Service Worker（处理图标点击切换抽屉消息、用户触发的订阅源拉取）
│   ├── content.ts            # 注入 mp.weixin.qq.com 的隔离世界入口，挂载 Shadow DOM 根节点
│   ├── main-world-bridge.ts  # 注入页面 MAIN world 的轻量桥接脚本（封装 window.__MP_Editor_JSAPI__ 调用）
│   └── options/              # 独立扩展设置/授权页（处理 optional_host_permissions 域名动态授权与高级数据管理）
├── editor-bridge/            # 微信编辑器底层适配层（JSAPI 桥接、DOM 探测、安全注入/写回、选区读写、图片拾取）
├── templates/
│   ├── registry.ts           # 统一的模板注册中心（聚合内置模板 + 本地已安装社区模板包）
│   ├── packLoader.ts         # 社区 JSON 模板包解析、zod Schema 校验、安全清洗与外部订阅源拉取
│   ├── styles/               # 内置原创基础样式组件库（标题、卡片、引用、分割线、引导栏）
│   └── svg/                  # 内置原创参数化 SVG 交互模板库（Schema + 渲染函数）
├── formatters/               # 全文一键格式化、中英文加空格、清格式、主题色替换、Markdown 转内联 HTML
├── storage/                  # chrome.storage.local 封装 + JSON 配置导入导出与 zod Schema 校验
├── ui/
│   ├── components/           # 悬浮开关按钮、抽屉容器、色板、变体调节条、SVG 参数表单、实时预览框
│   └── tabs/                 # 样式库 / SVG 交互 / 一键排版 / 效率工具 / 设置与数据
└── utils/                    # HTML/SVG 安全清洗（含 SMIL 钩子）、深色模式安全色校验、微信合规校验工具
```

## 3. 微信编辑器底层适配层设计（`EditorBridge`）

微信公众号网页端新版正文区基于 **ProseMirror**（`contenteditable` 富文本区域），且微信官方已向第三方插件开放挂载在页面主世界的 **`window.__MP_Editor_JSAPI__`**。适配层必须封装以下稳定接口，业务 UI 禁止直接操作宿主 DOM：

### 3.1 编辑器探测与主世界桥接
- **优先对接官方 JSAPI（`MAIN` world 桥接）**：
  - 由于 Content Script 运行在隔离世界（`ISOLATED` world）无法直接访问页面 `window.__MP_Editor_JSAPI__`，需通过 `entrypoints/main-world-bridge.ts`（`world: 'MAIN'`）注入轻量桥接脚本，使用带消息标识与超时机制的 `window.postMessage` / `CustomEvent` 与 Content Script 通信。
  - 初始化时先调用 `mp_editor_get_isready`，确认 `isReady === true && isNew === true` 后启用一级官方接口通道。
- **DOM 节点探测（用于降级通道与 UI 挂载判定）**：
  - 候选正文选择器按优先级探测：
    1. `#js_editor .ProseMirror`
    2. `.ProseMirror[contenteditable="true"]`
    3. `#ueditor_0`（iframe 兜底，兼容旧版或灰度回退页面）
  - 使用节流后的 `MutationObserver` 结合 URL/路由特征惰性探测，确保仅在存在正文编辑区时才显示悬浮开关按钮，避免在公众号首页、草稿箱列表页产生性能开销。

### 3.2 安全内容注入与全文写回机制（核心防坑）
- **严禁直接赋值 `editor.innerHTML`，亦严禁直接原地修改宿主 DOM 节点的 `style`**（ProseMirror 不会将原地 DOM 样式改动同步回内部文档模型，会导致无法撤销、草稿保存或重渲染后样式丢失）。所有局部插入、全文格式化、主题色替换、图片美化都必须走编辑器模型事务通道。
- **三级注入与写回策略**：
  1. **一级：官方 `window.__MP_Editor_JSAPI__`（默认优先）**
     - 局部插入：`mp_editor_insert_html({ html, isSelect: false })`
     - 全文读写：`mp_editor_get_content` / `mp_editor_set_content({ content })`
     - 选区读写与监听：`mp_editor_set_selection`、`selectionchange`、`contentchange`
  2. **二级：合成 `ClipboardEvent('paste')`（JSAPI 不可用时的降级方案）**
     - 先聚焦编辑器并将光标恢复到最近一次记录的 `Range`（若无有效选区，则定位到正文末尾），**必须等待 `selectionchange` 或下一渲染帧确认 ProseMirror 已同步选区后再派发事件**（同步立刻派发会导致内容错插到旧光标位置）。
     - 在待插入的最外层块级节点上附加 `data-pm-slice="0 0 []"`（防止 ProseMirror 剪贴板解析器将块级 `<section>` 拆平合并进当前 `<p>` 导致外层样式丢失）。
     - 构造 `DataTransfer` 写入 `text/html` 与 `text/plain`，在编辑器节点派发 `new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true })`，走 ProseMirror 原生粘贴管线以支持 `Ctrl+Z` 与自动保存。
  3. **三级：系统剪贴板兜底（极端改版兼容）**
     - 若一、二级通道均不可用，在抽屉顶部给出清晰提示，并将清洗后的内联 HTML 写入系统剪贴板（`ClipboardItem`），引导用户手动按 `Ctrl+V` 粘贴。
- **选中即套样式（Wrap Selection）**：
  - 优先读取官方 `selectionchange` 返回的选区片段（或 `window.getSelection()` 的 `Range` 内容），**保留安全行内格式**（如 `<strong>`、`<em>`、行内 `<span>` 颜色/下划线），同时剥离 `<span leaf>`、`data-pm-slice` 等微信内部壳层与冗余属性；
  - 将清洗后的内容填入目标样式模板的 `{{content}}` 槽位，按块级边界替换选区，**严禁将块级 `<section>` 嵌套进 `<span leaf>` 内部**。

### 3.3 微信 HTML/CSS 硬约束规范（对齐 `wechatjs/verify-article-structure-spec`）
所有模板与格式化输出在注入前必须经过 `sanitizeForWeChat(html)` 管线，并满足微信官方文章结构校验规范：
- **内联与安全底线**：最外层使用 `<section>` 包裹，所有视觉样式必须为**内联 `style="..."`**，禁止 `<style>` 标签、外部样式表、外部字体及 `<script>`。
- **禁止自定义 `font-family`（官方规范 §3）**：模板与全文格式化**不得设置任何 `font-family`**，以遵循公众号默认字体栈，避免 iOS 17+ 出现字号与字间距渲染不一致；一键清格式时应主动清除外部复制带入的 `font-family`。
- **禁止使用 `!important`（官方规范 §4.5.2）**：防止破坏平台公共样式以及深色模式算法的样式覆盖。
- **DOM 嵌套与叶子节点规范（官方规范 §2.1–2.3）**：避免无意义的重复嵌套（单链路深度控制在 15 层以内）；`<span leaf>` 内严禁包裹块级元素（`<section>`/`<div>`/`<p>`），`<section nodeleaf>` 仅允许包裹官方组件或 `<img>`。
- **属性禁用与响应式豁免（官方规范 §1.1–1.8）**：
  - 禁止 `position: fixed`、将 `<img>` 设为 `opacity: 0` 叠加 SVG 背景图、透明 `caret-color`、以及多行文字的过小 `line-height`；
  - 避免输出固定大像素宽度导致跨屏溢出或居中不一致；横向滚动容器与固定尺寸 SVG 交互容器需显式添加微信官方豁免属性 **`data-ignore-width`**；
  - `height: 0` 折叠技巧仅允许用于合规的 SVG 交互容器结构内，禁止对普通文本容器设置 `height: 0`；
  - 代码块 `<pre><code>` 必须带 `overflow-x: auto`（或 `white-space: pre-wrap`），防止窄屏水平截断触发 `pre` 违规；
  - 避免生成与外层对齐方向冲突的 `text-align: start` / `end`。
- **外链规则**：外部超链接（非 `mp.weixin.qq.com` 域名）在微信正文发布时会被自动清除，Markdown 转换时必须提供「外链自动转为文末脚注」开关。
- **深色模式兼容（官方规范 §4）**：
  - 避免使用纯黑（`#000000`）配纯白背景或高饱和底色，优先使用低饱和柔和色板与清晰对比度；
  - **文字背景尽量不使用 CSS 渐变**（微信深色模式会将文字渐变背景混合为纯色；仅纯装饰无文字容器如分割线/装饰条可保留渐变）；
  - 微信深色模式算法**不会处理 SVG**，SVG 模板中的线条与文字应使用 `currentColor` 或自带浅色底卡片，防止在深色模式底色 `#191919` 下不可见。

## 4. UI 交互规范：纯侧边抽屉 & 随开随关

- **关闭态（默认）**：不在编辑页注入任何侧边栏或顶部工具条；仅在浏览器右侧边缘提供极简悬浮开关（可上下拖动、支持配置隐藏，隐藏后仍可通过点击浏览器右上角插件图标呼出）。
- **展开态（纯侧边抽屉）**：
  - 固定贴靠视口右侧，宽度 `360px`（支持 `320px–440px` 拖拽调节），顶部带一键收起/关闭按钮及主题色快捷切换器。
  - 抽屉内部包含 5 个核心 Tab：

| Tab 名称 | 核心功能 |
| :--- | :--- |
| 样式库 | 分类筛选（标题 / 卡片引用 / 分割线 / 文首文末引导 / 社区模板包 / 我的收藏）、关键字搜索、圆角与边框变体快捷切换、悬浮预览、点击一键插入或包裹选中文字 |
| SVG 交互 | 选择大众高频交互模板（含内置与社区模板包）→ 弹出参数配置表单（填字、换图、改色）→ 实时交互预览 → 一键插入 |
| 一键排版 | 全文格式化规则勾选、预设方案切换（如“极简干货”“清爽阅读”）、一键执行全文排版、一键换主题色、一键清格式 |
| 效率工具 | Markdown 粘贴转排版、正文图片批量美化（圆角/阴影/图注）、手机端宽屏预览 + 微信深色模式模拟预览、本地样式剪藏 |
| 设置与数据 | 个人偏好配置、**社区 JSON 模板包管理与外部订阅源管理**、本地收藏与排版预设的 JSON 导出/导入、重置默认数据、开源仓库与版本信息 |

## 5. 声明式模板、参数化 SVG 与社区生态规范

### 5.1 基础样式模板 Schema 与参数化变体
每个样式组件为独立注册项，并支持通过**变体参数（主题色、圆角、底纹深浅）**将少量核心结构组合成丰富的视觉样式：
```ts
export interface StyleVariantOptions {
  content?: string;
  primaryColor: string;
  borderRadius?: 'none' | 'sm' | 'md' | 'lg'; // 对应 0px / 4px / 8px / 12px
  surfaceTone?: 'light' | 'subtle' | 'solid'; // 边框/底纹风格变体
}

export interface StyleTemplate {
  id: string;
  name: string;
  category: 'title' | 'card' | 'quote' | 'divider' | 'guide' | 'custom';
  tags: string[];
  author?: string;
  sourcePackId?: string; // 区分内置模板与社区模板包
  supportsWrapSelection: boolean; // 是否支持选中正文后直接套壳
  render: (options: StyleVariantOptions) => string;
}
```

**首批内置大众高频基础样式清单（纯原创内联样式，支持一键换主题色与变体切换）**：
- **标题（8 款）**：左竖线简约标题、序号胶囊标题、色块底纹高亮标题、居中上下细线标题、双色微标标题、斜杠极简标题、渐变下划线标题（渐变仅作用于无文字装饰条）、方框编号标题。
- **卡片与引用（6 款）**：左边框简约引用块、浅色底纹 Tips 提示卡、双引号金句卡、虚线/实线内容框、序号要点列表卡、双栏对比卡。
- **辅助组件（5 款）**：渐变细线分割线（无文字纯装饰容器）、圆点装饰分割线、文字居中分割线、文首导读摘要框、文末「点赞 / 在看 / 分享 / 关注」引导卡片。

### 5.2 参数化 SVG 交互模板引擎
由于微信 ProseMirror 编辑器难以直接双击修改 SVG 内部文字与图片，**所有 SVG 交互模板必须采用「选模板 → 表单填字/换图 → 实时点击预览 → 一键插入」流程**。

```ts
export type SvgFieldType = 'text' | 'textarea' | 'color' | 'number' | 'image' | 'imageList';

export interface SvgTemplateField {
  key: string;
  label: string;
  type: SvgFieldType;
  defaultValue: unknown;
  required?: boolean;
  hint?: string;
}

export interface SvgInteractiveTemplate {
  id: string;
  name: string;
  category: 'expand' | 'gallery' | 'switch' | 'scroll' | 'tabs';
  description: string;
  sourcePackId?: string;
  fields: SvgTemplateField[];
  renderSvgHtml: (values: Record<string, unknown>, primaryColor: string) => string;
}
```

**SVG 交互跨端合规策略（关键）**：
- **图床域名**：微信要求 SVG 中引用的图片必须是微信官方图床域名（`mmbiz.qpic.cn`），外部图链会被拦截。插件在图片字段表单中提供两种无痛方案：
  1. **一键拾取当前文章图片**：扫描当前编辑器正文已上传的 `<img>` 列表，用户点选缩略图即可自动填入合法的微信图床 URL。
  2. **手动粘贴微信图片链接**：校验 URL 合法性并给出非微信域名警告提示。
- **跨端触发（官方规范 §1.7 `animate-begin`）**：所有交互式 SVG 的 `<animate>`、`<animateTransform>`、`<animateMotion>` 元素的 `begin` 属性**必须同时包含 `touchstart` 与 `click`**（即 `begin="touchstart; click"`），确保移动端与 PC 端均可触发且不报合规警告。
- **宽度豁免与深色可读性**：横向滚动容器与固定尺寸 SVG 交互容器须带 `data-ignore-width`；SVG 内文字/线条避免写死纯黑，优先使用 `currentColor` 或自带浅色底卡片。

**首批内置 5 类大众高频原创新写 SVG 交互模板（纯声明式 SVG + SMIL/内联 CSS，零 JS）**：
1. **点击展开 / 收起卡片**：点击封面条或按钮平滑展开隐藏文案/答案，适合剧透保护、长折叠说明、问答揭晓。
2. **左右滑动多图画廊**：基于横向滚动容器或 SVG 视口滑动，支持 2~6 张图片自由增减与配文。
3. **点击切换图片 / 翻牌揭晓**：点击正面图切换至背面图（前后对比、盲盒揭晓、封面变身）。
4. **纵向滑动容器**：固定高度框内上下滑动浏览长清单、长对话记录或长截图。
5. **多 Tab / 选项点击切换卡片**：点击不同标签切换展示对应内容，适合日程表、多方案对比。

### 5.3 版权与开源合规策略（关于从热门文章提取模板）
- **公共仓库模板库**：严格坚持**100% 原创手写**的干净代码（MIT 协议）。可借鉴热门推文的通用交互创意与版式灵感独立重写，但**严禁批量抓取商业编辑器（秀米、135、壹伴、E2 等）或微信公众号推文的源码打包进开源仓库**，规避著作权侵权与不正当竞争风险。
- **用户端个人剪藏（Phase 3 可选功能）**：在「效率工具」中提供**本地 HTML 片段清洗与收藏器**——用户可手动粘贴自己拥有使用权的局部 HTML 片段，工具自动剥离微信冗余属性（如 `data-pm-slice`、无用空标签），保存至用户本地浏览器的「我的收藏」，不上传公共仓库。

### 5.4 社区 JSON 模板包导入与外部订阅源机制（开源生态扩展）
为在不增加维护负担和版权风险的前提下持续提供多样化样式与 SVG 模板，插件采用**声明式 JSON 模板包（Template Pack）**机制，支持社区自由创作与分享：

**1. 社区模板包标准 Schema（纯声明式，严禁可执行 JS）**：
```ts
export interface DeclarativeStyleItem {
  id: string;
  name: string;
  category: 'title' | 'card' | 'quote' | 'divider' | 'guide';
  tags: string[];
  supportsWrapSelection: boolean;
  // 使用安全占位符模板，如 {{content}}、{{primaryColor}}、{{borderRadius}}
  htmlTemplate: string;
}

export interface DeclarativeSvgItem {
  id: string;
  name: string;
  category: 'expand' | 'gallery' | 'switch' | 'scroll' | 'tabs';
  description: string;
  fields: SvgTemplateField[];
  // 纯声明式 SVG/HTML 模板字符串，按 {{fieldKey}} 和 {{primaryColor}} 插值替换；
  // 若含 imageList 等数组字段，仅支持无脚本的受限循环块语法 {{#each fieldKey}}...{{this}}...{{/each}}
  svgTemplate: string;
}

export interface TemplatePackManifest {
  schemaVersion: 1;
  packId: string;        // 唯一标识，如 "community-minimal-pack"
  name: string;          // 模板包展示名称
  version: string;       // 语义化版本号，如 "1.2.0"
  author: string;
  license: string;       // 推荐 "MIT" 或 "CC0-1.0"
  description?: string;
  homepage?: string;
  styles: DeclarativeStyleItem[];
  svgTemplates: DeclarativeSvgItem[];
}
```

**2. 两种获取与管理方式**：
- **本地 JSON 文件导入 / 导出**：在「设置与数据 → 模板包管理」中上传 `.json` 文件即可安装社区模板包；支持按模板包独立启用/禁用、查看来源与协议、或一键卸载。
- **外部 HTTPS 订阅源（类似油猴/主题商店）**：用户可手动添加公开的静态 JSON 订阅 URL（如 GitHub Raw、jsDelivr CDN 上的社区模板包地址）。**首次添加新域名时，引导至独立扩展页（`options.html`）点击授权按钮触发 `chrome.permissions.request()` 仅申请该目标域名权限**。插件**仅在用户主动点击「拉取/检查更新」时**请求最新 JSON（设置 10s 请求超时、单包体积上限 ≤ 512KB、失败保留旧缓存）并缓存在 `chrome.storage.local`，禁止后台静默高频轮询。

**3. 强制安全沙箱校验（核心底线）**：
- 社区 JSON 模板包**只能包含声明式模板字符串与字段配置**，渲染引擎严禁使用 `eval`、`new Function` 或执行任何外部脚本；导入与拉取时必须通过 `zod` 做严格运行时 Schema 校验。
- **`DOMPurify` 定制白名单（兼容 SMIL SVG 且阻断 XSS）**：
  - 注意 `DOMPurify` 默认 `svgDisallowed` 会剥离 `<animate>`、`<set>`、`<foreignObject>`。清洗管线需为 SVG 交互场景配置专用白名单：显式放行 `animate`、`set`（连同默认允许的 `animateTransform`、`animateMotion`）及必要 SMIL 属性（`begin`、`dur`、`fill`、`values`、`from`、`to`、`attributeName`、`restart`、`calcMode`、`keyTimes`、`keySplines` 等），**默认禁用 `<foreignObject>`**；
  - 必须注册 `DOMPurify.addHook('uponSanitizeAttribute', ...)` 强制校验 `attributeName` 仅允许安全视觉/几何属性（严禁 `href`、`xlink:href`、`src`、`on*` 等危险属性），并拦截 `values`/`to`/`from` 中的 `javascript:` 与非白名单 `url(...)`；
  - 所有社区模板在**导入入库时**与**最终插入编辑器前**均须通过上述清洗，强制剥离 `<script>`、`<iframe>`、`<object>`、`on*` 内联事件、`javascript:` 协议及非白名单外链。
- **按字段类型做上下文校验与转义**：
  - `text` / `textarea`：执行 HTML 实体转义；
  - `color`：仅允许合法色值正则（`#RGB` / `#RRGGBB` / `rgb(...)`），防止 CSS 注入；
  - `image` / `imageList`：强制校验 `https://mmbiz.qpic.cn/` 微信图床域名；
  - `number`：强制校验为有限数值及合法范围。

## 6. 核心功能模块详细规格

### 6.1 一键全文格式化引擎（`formatters/globalFormatter.ts`）
支持用户按需勾选规则并保存为多套本地预设：
- **基础排版参数**：正文字号（默认 `15px`）、行高（默认 `1.75`）、字间距（默认 `0.5px`）、段间距（默认 `16px`）、两端对齐（`text-align: justify`）、首行缩进开关。
- **智能文本清理**：
  - 中英文与数字之间自动加空格（盘古之白），跳过代码块与 URL。
  - 自动清理连续多余空行、首尾冗余空格。
  - 一键清除外部复制（Word/飞书/Notion）带入的杂乱背景色与异常字体。
- **保护机制**：执行全文格式化时，自动跳过已标记的 `<svg>` 交互块、代码块和自定义卡片内部结构，避免破坏精排组件。

### 6.2 一键换主题色
- 内置 6~8 套大众常用低饱和安全色主题（微信绿、商务深蓝、极简炭黑、暖杏橙、莫兰迪蓝灰、复古酒红等），并支持自定义十六进制色值。
- 切换主题色时，抽屉内所有样式预览实时变色；提供「同步替换当前文章内主题色」按钮，**以「记录旧主题色 + 精确/色系匹配内联 `style` 色值替换」为主方案**（通过 `EditorBridge` 读取并写回全文模型），`data-wx-fmt-role="primary"` 仅作可选辅助标记（因微信 ProseMirror Schema/草稿保存可能过滤未注册自定义属性，不强依赖其存活）。

### 6.3 手机端与深色模式模拟预览
- 在抽屉或模态层中提供 `375px` 手机视口实时预览当前编辑器内容。
- 提供「浅色 / 微信深色模式」一键切换开关，直接集成微信官方开源库 **`mp-darkmode`** 模拟手机暗黑阅读效果，帮助作者提前发现对比度问题。

### 6.4 Markdown 粘贴转排版（Phase 3）
- 在「效率工具」中提供 Markdown 输入框或剪贴板一键转换按钮：支持标题（自动套用用户选定的标题样式）、列表、引用、表格、代码块高亮（带 macOS 风格顶栏可选，`<pre><code>` 强制带 `overflow-x: auto` 避免窄屏截断）、以及**外链自动转文末脚注**。

### 6.5 图片一键美化（Phase 3）
- 一键为当前正文所有（或选中）图片应用：圆角（`0px / 6px / 12px`）、柔和阴影、居中对齐，以及在图片下方快速插入统一风格的灰色小字图注。
- 实现时必须通过 `EditorBridge` 读取 HTML 并增量更新 `<img>` 的安全内联 `style` 后**写回编辑器模型**（而非直接原地修改宿主 DOM），且严禁破坏 `data-src`、`data-ratio`、`data-w` 等微信原始属性。

### 6.6 本地存储与 JSON 导入导出
- 所有数据存储在 `chrome.storage.local`（默认配额 10MB，需对社区模板包缓存做总容量保护与单包 ≤ 512KB 上限限制），数据结构包含 `schemaVersion` 字段并通过 `zod` 校验以便未来平滑迁移：
  - `userSettings`（抽屉宽度、默认主题色、默认变体风格、悬浮球位置）
  - `formatPresets`（用户自定义一键排版方案列表）
  - `customTemplates`（用户收藏或剪藏的私有样式列表）
  - `installedPacks`（已安装的社区 JSON 模板包缓存、启用状态及订阅源 URL 记录）
- 提供「导出配置 JSON」与「导入配置 JSON（支持合并或覆盖）」，方便跨设备同步或在社区分享排版预设。

## 7. 分阶段开发路线图与验收标准（Milestones）

请开发 Agent **严格按以下三个阶段分步实现与自测**，每完成一个阶段先验收通过再进入下一阶段：

| 阶段 | 核心交付范围 | 验收标准（Definition of Done） |
| :--- | :--- | :--- |
| **Phase 1：核心骨架与基础排版（MVP）** | WXT + React + Tailwind v3（Shadow DOM）工程搭建、侧边抽屉与随开随关开关（含非编辑页提示）、`EditorBridge`（`MAIN` world `window.__MP_Editor_JSAPI__` 桥接 + 合成 `ClipboardEvent` 带 `data-pm-slice` 降级 + 剪贴板兜底 + 选区包裹）、首批基础样式库（支持主题色与圆角/底纹变体）、一键全文排版、一键清格式（含清除 `font-family`）、本地配置存储与 JSON 导入导出 | 1. 在 `mp.weixin.qq.com` 关闭插件时页面零视觉残留，非编辑页点击图标有友好提示；2. 点击任意样式可准确插入光标处，选中文字套壳保留安全行内格式且不破坏 `<span leaf>`；3. 插入与全文格式化后 `Ctrl+Z` 撤销正常，微信草稿保存与手机预览样式不丢失；4. 核心 formatter 具备 Vitest 单元测试，且首批内置样式导出样例通过 `verify-article-structure` CLI 合规检查 |
| **Phase 2：参数化 SVG 交互引擎与预览** | `SvgInteractiveTemplate` 引擎与动态表单渲染器、当前文章微信图片拾取器、5 类原创新写 SVG 交互模板（统一 `begin="touchstart; click"` 与 `data-ignore-width`）、抽屉内交互实时预览、手机宽屏 + `mp-darkmode` 深色模式模拟预览 | 1. 5 类 SVG 模板均可通过表单改字/换图/改色并在预览区真实触发交互；2. 插入公众号后台并发送到手机端微信与 PC 端预览，点击展开/滑动/翻牌等交互全部正常工作，且通过 `verify-article-structure` 检查；3. 深色模式预览无明显文字不可读问题 |
| **Phase 3：进阶工具、社区模板生态与开源发布就绪** | **社区 JSON 模板包导入/导出与外部 HTTPS 订阅源（含扩展页 `options.html` 域名级动态授权、`zod` 校验、支持 `{{#each}}` 循环块、`DOMPurify` SMIL 白名单与 `attributeName` 钩子）**、Markdown 转微信内联排版（含代码高亮 `overflow-x: auto` 与外链脚注）、图片一键美化（走模型写回，保护 `data-src`/`data-w`）、本地 HTML 样式剪藏与清洗器、开源文档（`README.md`、`CONTRIBUTING.md` 社区模板包编写指南、MIT `LICENSE`） | 1. 导入标准 JSON 模板包或经扩展页授权后订阅公开测试 URL，样式与 SVG 模板（含 SMIL 交互与多图列表）立即可用，且 `<script>`/`onerror`/`<animate attributeName="href" to="javascript:...">` 等恶意载荷被自动拦截剥离；2. Markdown 转换粘贴格式完整且不触发 `pre` 违规、图片美化保存草稿不丢失且不破坏微信 `data-src` 等原始属性；3. 社区贡献者仅凭 `CONTRIBUTING.md` 即可在 5 分钟内编写并发布一个合规 JSON 模板包 |

## 8. 给开发 Agent 的执行约束与防坑清单

1. **禁止样式泄漏**：插件所有 UI 元素必须挂载在独立 Shadow DOM 容器中，使用 Tailwind CSS v3（禁止引入破坏宿主或依赖宿主 `@property` 的全局 CSS reset）。
2. **保护图片属性与模型一致**：修改正文 `<img>` 样式时，必须通过 `EditorBridge` 写回文档模型（严禁仅在 DOM 上直接改 `img.style`），且只增量调整 `border-radius`、`box-shadow` 等安全内联属性，**严禁删除或改写微信自带的 `data-src`、`data-ratio`、`data-w` 等属性**，否则发布后图片会裂开。
3. **优雅降级**：`EditorBridge` 严格遵循「官方 `__MP_Editor_JSAPI__` → 合成 `ClipboardEvent`（带 `data-pm-slice="0 0 []"` 且等选区同步）→ 复制带样式 HTML 到剪贴板（手动 `Ctrl+V` 粘贴）」三级降级，保证微信改版后插件永不彻底瘫痪。
4. **模板隔离与安全边界**：内置模板保持纯函数渲染、零外部 CDN 依赖；外部社区 JSON 模板包严格限定为纯声明式占位符/受限 `{{#each}}` 渲染，经 `zod` 校验、按字段类型上下文过滤、并由定制 SMIL 白名单与 `attributeName` 安全钩子的 `DOMPurify` 清洗，禁止任何动态脚本执行。
5. **MV3 权限调用边界**：`chrome.permissions.request()` 只能在扩展独立页（`options.html` / 授权弹窗页）的同步用户点击回调中调用，严禁在 Content Script 或异步消息监听器中直接调用。