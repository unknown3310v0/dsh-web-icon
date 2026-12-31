# Changelog

## 0.1.0 - 2026-12-31

首个公开版本，汇总此前未公开发布的本地开发版本（下方「历史开发版本」）的全部内容：

- 为 DSH 聊天流、联网搜索工具结果（`WebBlock`，含 `web_search` 与 `web_fetch`）和右侧栏 Markdown 文件预览中的外部链接显示真实网站图标；图标按站点 `/favicon.ico` → `icon.horse` → DuckDuckGo → Google S2 逐级降级，全部失败时保留 DSH 原生链接图标。
- 同一 origin 在聊天流与 Markdown 预览间共享一次加载，并按 origin 缓存成功与失败结果；使用 `IntersectionObserver` 懒加载；处理 `href` 变化、节点移除、宿主重渲染与插件卸载时的清理。
- 不再复用 DSH 原生 `<svg>` 作为 favicon 画布，改为在链接内插入插件自有的 `span[data-dsh-web-icon-glyph]` 并隐藏原生图标，兼容会隐藏 `.linkIcon` 的主题（如 `dsh-claude-style`）；glyph 继承原生图标的 margin / vertical-align / flex，尺寸 1.1em，`forced-colors` 模式下回退为原生图标。
- 适配 DSH `0.2.1-alpha.5` 及以上的 0.2.x / 0.3.x / 0.4.x，已在 DSH 0.4.0-rc.2 + Claude Style 主题下验证。
- 增加浏览器级主题级联回归（`npm run test:browser`）与单元测试，补充 `examples/` 测试示例与安装说明。

## 历史开发版本（未公开发布）

### 0.3.0 - 2026-12-31

- 结构性改造：不再复用 DSH 原生 `<svg>` 作为 favicon 画布，而是在链接内插入插件自有的 `span[data-dsh-web-icon-glyph]`，并隐藏原生图标；主题隐藏 `.linkIcon` 不再影响图标显示。
- glyph 继承原生图标的 margin / vertical-align / flex，尺寸为 1.1em；宿主重渲染移除 glyph 后会自动补回，卸载、失败、`href` 变化时清理。
- 加固 glyph 的 display / visibility / opacity / background 覆盖，`forced-colors` 仍回退为原生图标。
- 增加浏览器级主题级联回归（`npm run test:browser`）及相关单元测试。

### 0.2.2 - 2026-12-30

- 修复与 `dsh-claude-style` 主题的兼容：该主题会隐藏 DSH 原生 `.linkIcon` 图标；现在对已成功加载 favicon 的链接图标强制恢复 `display: inline-block`，图标可正常渲染。
- 已在 DSH 0.4.0-rc.2 + Claude Style 主题下验证。

### 0.2.1 - 2026-12-29

- 扩展 DSH 兼容范围：`engines.dsh` 改为 `>=0.2.1-alpha.5 <0.5.0-0`，覆盖 DSH 0.2.x / 0.3.x / 0.4.x；已在 0.4.0-rc.1 上验证聊天链接图标装饰。

### 0.2.0

- Renamed the package and plugin id to `dsh-web-icon`.
- Renamed internal attributes, CSS variables, and client module id to match.
- Updated display titles to Web icons / 网页图标.
- Added test fixtures under `examples/`.

### 0.1.0

- Initial local-only release.
- Decorates external links in chat flow, web-search tool results (`WebBlock`), and Markdown file previews.
- Adds per-domain caching, lazy loading, timeout fallback, placeholder validation, and cleanup.
