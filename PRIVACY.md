# 隐私政策（Privacy Policy）

**最后更新日期**：2026-12-12  
**适用扩展**：公众号轻量排版助手（WeChat MP Light Formatter）

## 1. 数据收集声明

**本扩展不收集、不存储、不传输、不出售任何用户的个人身份信息、浏览历史、账号凭据或文章内容。**

- 零后端服务器：本扩展不包含任何远程 API 服务器、统计埋点（Analytics）或广告 SDK。
- 纯本地存储：用户的排版偏好设置、主题色、自定义排版预设、本地收藏/剪藏样式及已安装的社区模板包缓存，全部仅保存在用户本机浏览器的 `chrome.storage.local` 中，用户可随时通过扩展「设置」页一键导出或清空。

## 2. 权限使用说明

| 权限 | 用途说明 |
| :--- | :--- |
| `storage` | 在本地浏览器保存用户偏好、排版预设、收藏样式及模板包缓存 |
| `https://mp.weixin.qq.com/*` | 仅在微信公众号后台图文编辑页挂载侧边排版抽屉，并通过官方编辑器 JSAPI / 兼容通道安全插入或排版内容 |
| `optional_host_permissions` (`https://*/*`) | 默认不授予任何域名权限。仅当用户在独立扩展设置页（`options.html`）主动添加外部 HTTPS 社区 JSON 模板包订阅源时，才按目标域名向浏览器申请最小化访问权限，且仅在用户手动点击「拉取/更新」时发起单次只读 GET 请求 |

## 3. 第三方内容安全

外部导入的社区 JSON 模板包严格限定为纯声明式 HTML/SVG 模板，导入与渲染前均经过 `zod` Schema 校验与 `DOMPurify` 安全清洗，严禁执行任何远程脚本或外部代码。

## 4. 联系方式

如对本隐私政策有任何疑问，请通过本项目的开源仓库 Issues 页面联系维护者。

---

## English Summary

**WeChat MP Light Formatter** does not collect, transmit, or share any personal data, browsing history, or article content. All user preferences, presets, favorites, and template pack caches are stored locally via `chrome.storage.local`. Host access is strictly limited to `https://mp.weixin.qq.com/*`, with optional per-origin HTTPS permissions requested only upon explicit user action in the options page to fetch user-specified static JSON template packs.
