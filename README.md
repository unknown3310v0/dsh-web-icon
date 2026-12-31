# dsh-web-icon

为 DeepSeek Harness 中的外部链接显示真实网站图标。插件只修改链接的展示，不修改会话事件、消息内容或模型上下文。

## 安装

在 DSH 的 **Plugins** 页面搜索「网页图标 / Web icons」（市场收录后），或使用 CLI 安装到 web profile：

```bash
dsh plugin --profile web add dsh-web-icon
```

安装后在 **Plugins** 中启用并刷新页面。刚发布 24 小时内的版本，DSH 内置的 pnpm 可能不会自动选中，可显式指定版本：

```bash
dsh plugin --profile web add dsh-web-icon@0.1.0
```

## 覆盖位置

- 聊天流正文（`conversation.chat.flow` / `conversation.chat.node`）
- 联网搜索工具结果（`WebBlock`，包含 `web_search` 与 `web_fetch`）
- 右侧栏 Markdown **文件**预览（`data-document-preview` 为 Markdown 渲染器）

当前版本不处理上下文摘要、计划等其它 Markdown 视图，也不处理侧栏设置页或插件文档里的链接。

## 行为

- 图标按以下顺序尝试：站点自身 `/favicon.ico` → `icon.horse` → DuckDuckGo → Google S2；
- 每个来源都有超时保护（站点图标、DuckDuckGo、Google 各 1 秒；`icon.horse` 的请求与解码各 1 秒），失败后进入下一级，全部失败时保留 DSH 原生链接图标；
- 同一来源（origin，包含协议、主机与端口）在聊天流与 Markdown 预览中共享一次加载，并按 origin 缓存成功与失败结果；
- 使用 `IntersectionObserver` 只在链接接近可见时加载；
- 处理 `href` 变化、节点移除、宿主重渲染和插件卸载时的清理，包括清理跳过标记与插件插入的 glyph；
- 支持多个聊天流容器，不依赖单一 `querySelector`；
- 加载成功后插入插件自有的 glyph 节点（`data-dsh-web-icon-glyph`）绘制 favicon，并隐藏 DSH 原生 `<svg>`；主题隐藏原生链接图标不再影响显示。glyph 的 margin / vertical-align / flex 从原生图标的计算样式复制，尺寸为 1.1em。

## 数据与隐私

加载图标时，浏览器会访问目标站点的 `/favicon.ico`；若失败，还会把域名发给 `icon.horse`、`icons.duckduckgo.com`、`www.google.com`。这些第三方服务能看到链接域名。图标请求设置了 `no-referrer`，不发送页面 Referer；插件不发送页面正文，也不读取或写入会话数据。禁用插件后会移除样式、链接上的装饰属性（含跳过标记）与插件插入的 glyph 元素。

## 已知限制

- DSH 当前没有链接图标的官方 slot，本插件通过已知的 `data-slot` / `data-web` / `data-document-preview` 容器进行 DOM 增强；DSH 结构变化时可能需要适配。
- 当前版本为浏览器端直接加载，尚未包含 Host 同源图标代理与磁盘缓存。
- 仅对带 `http(s)` 地址、有文字且带 DSH 链接图标 `<svg>` 的链接生效。
- 为改善透明底或深色 favicon 在暗色主题下的可见性，图标背后会加一层很淡的主题色底板；`forced-colors` 模式下回退为 DSH 原生图标。
- glyph 的尺寸固定为 1.1em，布局值在装饰时从原生图标计算样式复制；运行中切换主题导致原生图标尺寸变化、或宿主移除原生 `<svg>` 时，可能需要刷新页面或等待 DOM 变化后重新装饰。
- 主题若自己用 `a::before` / `a::after` 添加链接图标，仍可能与 favicon 视觉重叠；这需要主题侧与本插件约定不叠加。
- 适配 DSH `0.2.1-alpha.5` 及以上的 0.2.x / 0.3.x / 0.4.x；兼容范围见 `package.json` 的 `engines.dsh`（上界排除 0.5 预发布）。DOM 钩子 `conversation.chat.flow` 自 0.2.1-alpha.5 起存在，已在 0.4.0-rc.2 + Claude Style 主题下验证聊天链接图标装饰。

## 测试示例

- [examples/coverage-test.md](examples/coverage-test.md)：主覆盖用例（Markdown 预览、聊天流、图标源、负例、上下文）
- [examples/long-list.md](examples/long-list.md)：长列表与懒加载测试
- [examples/README.md](examples/README.md)：逐项测试步骤与对话提示词
- 浏览器主题级联回归：`npm run test:browser`（需要本机 Chrome/Chromium，可用 `CHROME_PATH` 指定）

## 开发

```bash
npm install
npm run build   # 由 src/entry.js 生成 client.js
npm test        # 构建校验 + 单元测试
npm run test:browser  # 可选：真实 Chrome 下的主题冲突回归
```

- `src/engine.js`：链接发现、DOM 观察、懒加载、按域名缓存与图标源降级
- `src/style.js`：只作用于已加载成功链接的样式
- `src/entry.js`：DSH Client 入口
- `scripts/build-client.mjs`：打包为 `window.__ModuleLoader__.load(...)` 产物
