# 贡献指南 & 社区 JSON 模板包编写手册（5 分钟上手）

欢迎为 **公众号轻量排版助手** 贡献代码或分享你的原创 **社区 JSON 模板包**！

为保障开源版权合规，公共仓库与社区模板包仅接受**原创代码**（推荐 MIT 或 CC0-1.0 协议），请勿搬运或抓取商业编辑器源码。

---

## 5 分钟编写一个合规 JSON 模板包

社区模板包是一个纯声明式的 `.json` 文件（体积上限 `512KB`），**不包含任何可执行 JavaScript**。你可以直接参考仓库中的示范文件 [`examples/community-minimal-pack.json`](./examples/community-minimal-pack.json)。

### 1. 标准清单结构（`TemplatePackManifest`）

```json
{
  "schemaVersion": 1,
  "packId": "my-clean-pack",
  "name": "我的极简模板包",
  "version": "1.0.0",
  "author": "your-github-name",
  "license": "MIT",
  "description": "简洁清晰的排版样式与互动卡片",
  "styles": [],
  "svgTemplates": []
}
```

> `packId` 须满足 `/^[a-z0-9][a-z0-9-_]{1,63}$/`（小写字母、数字、连字符或下划线）。

### 2. 添加基础样式（`styles`）

基础样式支持 3 个内置占位符：
- `{{content}}`：正文内容（当 `supportsWrapSelection: true` 时自动填入用户选中的安全行内 HTML）
- `{{primaryColor}}`：用户当前选定的主题色（合法 `#RRGGBB`）
- `{{borderRadius}}`：用户当前选定的圆角像素值（`0px` / `4px` / `8px` / `12px`）

```json
{
  "id": "clean-h2",
  "name": "左侧微标标题",
  "category": "title",
  "tags": ["标题", "极简"],
  "supportsWrapSelection": true,
  "htmlTemplate": "<section data-wx-fmt-block=\"style\" style=\"margin: 20px 0 12px; padding-left: 10px; border-left: 4px solid {{primaryColor}}; border-radius: {{borderRadius}};\"><p style=\"margin: 0; font-size: 17px; font-weight: 700; color: #222222;\">{{content}}</p></section>"
}
```

### 3. 添加参数化 SVG 交互模板（`svgTemplates`）

`fields` 支持 6 种字段类型：`text`、`textarea`、`color`、`number`、`image`、`imageList`。

- 标量字段使用 `{{fieldKey}}` 与 `{{primaryColor}}` 插值；
- 数组字段（如 `imageList`）支持受限的无脚本循环块：
  ```html
  {{#each images}}
    <img src="{{this}}" data-src="{{this}}" style="width: 100%; border-radius: 6px;" />
  {{/each}}
  ```

### 4. 微信合规与安全红线（自动校验）

所有模板在导入与插入前都会经过 `zod` 校验与 `DOMPurify` 安全清洗，请遵守以下规范以避免属性被自动剥离：

1. **禁止 `font-family` 与 `!important`**：遵循微信默认字体栈与深色模式覆盖规则。
2. **纯内联 `style="..."`**：禁止 `<style>`、`<script>`、`<iframe>`、`<foreignObject>` 与 `on*` 事件属性。
3. **跨端 SMIL 触发**：所有交互 `<animate>` / `<animateTransform>` / `<animateMotion>` 必须同时包含 `touchstart` 与 `click`，即 `begin="touchstart; click"`。
4. **SMIL `attributeName` 安全白名单**：仅允许安全视觉/几何属性（如 `opacity`、`height`、`width`、`fill`、`transform` 等），严禁动画化 `href` / `xlink:href` / `src`。
5. **宽度豁免与微信图床**：固定尺寸 SVG 或横向滚动容器须添加 `data-ignore-width="true"`；图片 URL 仅允许 `https://mmbiz.qpic.cn/` 微信官方图床域名。

### 5. 本地测试与发布分享

1. 在插件抽屉「设置 → 社区 JSON 模板包 → 导入本地 .json」直接导入测试。
2. 若希望供社区一键订阅，将 `.json` 文件上传至 GitHub 仓库，复制其 HTTPS Raw 链接（或 jsDelivr CDN 链接），其他用户在插件「独立扩展设置页」授权该域名后即可一键订阅。
