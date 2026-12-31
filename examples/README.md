# dsh-web-icon 本地测试说明

前置条件：在 **Plugins** 中确认 `dsh-web-icon` 已启用（显示名称为 **网页图标** / **Web icons**）。如果刚修改过插件，刷新一次页面。建议同时打开浏览器 DevTools → Network，过滤 `favicon`、`icon.horse`、`duckduckgo`、`google`，以观察实际图标请求。

测试文件：

- `examples/coverage-test.md`：主覆盖用例（三处 surface + 各图标源 + 负例 + 各种 Markdown 上下文）
- `examples/long-list.md`：80 条链接，用于懒加载、长列表滚动与同源缓存

## 1. 右侧栏 Markdown 文件预览

打开 `coverage-test.md`，用右侧栏的 Markdown 预览查看，逐节核对：

- **第 1 节**：常见站点显示真实 icon（GitHub/Google/百度等）。
- **第 2 节**：DSH 原本已有单色品牌标记的站点（Wikipedia、知乎、B 站、V2EX、Stack Overflow、MDN）被真实 favicon 替换。
- **第 3 节**：DSH 原本只有通用地球图标的长尾站点，现在显示各自的图标。
- **第 4 节**：`example.com` / `example.org` 等无 `/favicon.ico` 的站点会走兜底源；`no-such-domain-abcxyz-99999.invalid` 的所有源都失败时，必须保留原地球图标（不能显示 16×16 或 48×48 占位图，也不能空白）。
- **第 5 节**：同一个 `https://github.com` 出现多次时，DevTools 中图标请求应只出现一次；后续链接复用缓存。
- **第 6 节**：列表、引用、表格、标题、加粗/斜体、尖括号自动链接、长文本换行、引用式链接都正常显示图标，且不破坏布局。
- **第 7 节**：相对路径、`mailto:`、`ftp:`、纯图片链接、行内代码、代码块里的 URL 不应出现 favicon；应保持 DSH 原生样式或无图标。
- **第 8 节**：打开 `long-list.md`，页面底部的追加链接在滚动到视口附近时才加载图标。

打开 `long-list.md` 后从上到下慢速滚动，观察 DevTools 中图标请求随滚动逐渐出现；同一 origin 的后续链接应复用已加载结果（Network 中可能显示为 memory cache 或无新请求）。

动态新增测试：保持 `coverage-test.md` 打开，编辑文件并在末尾追加一条 `[新链接](https://vite.dev/)`，保存后重新加载预览，新链接应被处理。

## 2. 聊天流正文中的 Markdown 链接

在聊天输入框发送下面这段（可复制）：

```text
请把下面这组 Markdown 链接原样放进你的最终回答：保留 Markdown 链接语法，不要放进代码块，也不要改成纯文本。

- [站点图标成功](https://github.com/)
- [品牌站点替换](https://en.wikipedia.org/)
- [长尾站点](https://vite.dev/)
- [兜底测试](https://example.com/)
- [无效域名测试](https://no-such-domain-abcxyz-99999.invalid/)
- [邮件负例](mailto:test@example.com)
```

预期：助手最终回答中的 HTTP(S) 链接显示真实图标；`mailto:` 链接保持原样；无效域名保持地球图标。注意链接必须作为 Markdown 链接渲染，不能出现在代码块中，否则不会成为可点击锚点。

## 3. 联网搜索工具结果（WebBlock）

**web_search 来源卡片：**

```text
请先调用 web_search 工具搜索 "DeepSeek Harness"，把工具调用行和搜索来源卡片保留在对话里（不要折叠/隐藏），然后简要总结。
```

如果工具结果默认被折叠，请在聊天流里展开工具调用/过程分组。搜索来源卡片中的每条链接都应显示图标。

**web_fetch 卡片：**

```text
请调用 web_fetch 工具抓取 https://example.com，把工具调用卡片保留在对话里，再说明抓取结果。
```

预期：`web_fetch` 卡片顶部 URL 链接与 `web_search` 来源列表都显示 favicon；它们对应 `data-web="fetch"` / `data-web="search"` 容器。若同一个域名也出现在 Markdown 预览里，应共享一次加载结果。

## 4. 图标源与占位图验证（DevTools）

- `no-such-domain-abcxyz-99999.invalid`：应看到站点 `favicon.ico` 失败 → `icon.horse` 请求（如果返回 `x-icon-fallback: true`）→ DuckDuckGo（48×48 占位图被拒绝）→ Google（16×16 占位图被拒绝）→ 原图标保留。
- `example.com`：站点通常没有 `/favicon.ico`，可观察后续源兜底；若最终没有可用图标，则保留原图标，不显示占位图。
- 请求不应带 Referer（`Referrer Policy: no-referrer`）。
- 检查 Network 中同一 origin 只发出一组图标请求，而不是每个链接各发一组。

## 5. 主题与无障碍

- 切换浅色/暗色主题：透明底或深色 favicon 背后应有很淡的主题色底板，图标仍然可见。
- 若系统开启强对比模式（Windows 高对比度等，`forced-colors: active`），应回退显示 DSH 原生图标，而不是空白。
- 链接文字、可访问名称不受影响；图标是装饰性的。

## 6. 禁用/卸载与清理

在 **Plugins** 中关闭 `dsh-web-icon`（或停用该 bundle）：

- 链接应恢复为 DSH 原生图标/站点标记；
- 链接上的 `data-dsh-web-icon` 属性（包括 `skip`）应被移除；
- 样式元素应被移除；
- 插件插入的 `[data-dsh-web-icon-glyph]` 元素应被移除；
- 重新启用并刷新页面后恢复功能。

## 7. 覆盖边界

**已覆盖**：聊天流正文与工具结果（含 `web_search` / `web_fetch`）、多个聊天流容器、右侧栏 Markdown **文件**预览、`href` 变化、动态插入、懒加载、同源缓存、失败保留原图标、卸载清理。

**当前版本未覆盖**：上下文摘要、计划等其它 Markdown 视图；设置页/插件文档中的链接；没有文字或没有 DSH 原生链接图标 `<svg>` 的链接；浏览器标签页 favicon；Host 同源代理/磁盘缓存（当前为浏览器直连各图标源）。

## 8. 主题兼容

- 启用 Claude Style 等会隐藏 DSH 原生链接图标的主题后，重复第 2 节：图标应仍然显示（favicon 画在插件自有 glyph 上，不依赖原生 svg 可见）。
- DevTools 中确认：`a[data-dsh-web-icon="ok"] > svg:first-child` 的计算样式为 `display:none`，`[data-dsh-web-icon-glyph]` 可见且带 `background-image`。
- 手动删除一个 glyph 元素后触发 DOM 变化并等待下一帧，应自动补回；每个已装饰链接只保留一个 glyph。
