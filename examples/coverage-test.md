# dsh-web-icon 覆盖测试

> 用法：在 DSH 右侧栏的 Markdown 文件预览中打开本文件；或把下面“聊天流测试”里的链接提示发给助手，让它原样输出到聊天回答中。
>
> 本文件覆盖：站点自身图标、DSH 品牌站点替换、长尾站点、兜底源、全失败保留原图标、同源缓存、不同 Markdown 上下文、以及不应处理的链接。
> 图标最终命中的源会随网络和服务状态变化；可在浏览器 DevTools 的 Network 面板过滤 `favicon`、`icon.horse`、`duckduckgo`、`google` 观察实际请求。

## 1. 常见站点：站点自身 `/favicon.ico`

- [GitHub](https://github.com/)
- [Google](https://www.google.com/)
- [百度](https://www.baidu.com/)
- [Bing](https://www.bing.com/)
- [Apple](https://www.apple.com/)

## 2. DSH 已有品牌站点标记：应被真实 favicon 替换

- [Wikipedia](https://en.wikipedia.org/)
- [知乎](https://www.zhihu.com/)
- [Bilibili](https://www.bilibili.com/)
- [V2EX](https://www.v2ex.com/)
- [Stack Overflow](https://stackoverflow.com/)
- [MDN](https://developer.mozilla.org/)

## 3. 长尾站点：DSH 原本只显示通用地球图标

- [Vite](https://vite.dev/)
- [Vitest](https://vitest.dev/)
- [SQLite](https://www.sqlite.org/)
- [GNU](https://www.gnu.org/)
- [Debian](https://www.debian.org/)
- [Kubernetes](https://kubernetes.io/)
- [TypeScript](https://www.typescriptlang.org/)
- [Python](https://www.python.org/)
- [Node.js](https://nodejs.org/)
- [React](https://react.dev/)
- [Vue](https://vuejs.org/)
- [D3](https://d3js.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Svelte](https://svelte.dev/)
- [Go](https://go.dev/)
- [Rust](https://www.rust-lang.org/)
- [DeepSeek](https://www.deepseek.com/)

## 4. 兜底链与失败情况

- [Example.com](https://example.com/)：站点通常没有 `/favicon.ico`，可观察后续图标源兜底。
- [Example.org](https://example.org/)：同上。
- [HTTPBin](https://httpbin.org/)：同上。
- [Neverssl（HTTP 链接）](http://neverssl.com/)：验证 `http://` 链接也能被处理。
- [无效域名](https://no-such-domain-abcxyz-99999.invalid/)：DNS 不存在；所有源都应失败，**保留 DSH 原来的地球图标**，不能出现 16×16 / 48×48 占位图，也不能空白。

> 如果 DevTools 中观察到 `icon.horse` 的响应头 `x-icon-fallback: true`，紧接着出现 DuckDuckGo 和 Google 请求，说明兜底与占位图校验已生效。

## 5. 同一 origin 缓存与去重

- [GitHub Copilot](https://github.com/features/copilot)
- [GitHub Issues](https://github.com/issues)
- [GitHub Explore](https://github.com/explore)
- [GitHub Pricing](https://github.com/pricing)

这四条都指向 `https://github.com`，正常情况下应共享同一份图标加载结果。

## 6. 不同 Markdown 上下文

- 列表中的链接：[Rust 官网](https://www.rust-lang.org/)

> 引用块中的链接：[Go 官网](https://go.dev/)

| 场景 | 链接 |
| --- | --- |
| 表格中的链接 | [Docker](https://www.docker.com/) |
| 表格中的链接 2 | [Podman](https://podman.io/) |

#### [标题中的链接](https://www.python.org/)

**[加粗链接](https://www.typescriptlang.org/)** 与 *[斜体链接](https://nodejs.org/)*

自动链接（尖括号形式）：<https://www.typescriptlang.org/>

长文本换行测试：[这是一个很长的外部链接文本，用来验证图标在行内和换行时的对齐与间距是否正常](https://developer.mozilla.org/en-US/docs/Web/HTTP)

引用式链接：[MDN（引用式）][mdn]

[mdn]: https://developer.mozilla.org/

行内代码中的 URL 不应被当成链接处理：`https://www.google.com/`

```text
代码块中的 URL 也不应被处理：
https://www.google.com/
```

## 7. 不应处理的链接（负例）

- [相对路径文件](../README.md)：应走 DSH 文件引用逻辑，不带网站图标。
- [邮件链接](mailto:test@example.com)：不是 HTTP(S)，不带网站图标。
- [FTP 链接](ftp://ftp.gnu.org/)：不是 HTTP(S)，不带网站图标。
- 图片链接：外部图片包装的链接应跳过图标处理。

  [![图片链接测试](https://www.google.com/favicon.ico)](https://example.com/)

- 文件预览中的 `.md` 相对链接（如 [长列表测试](long-list.md)）不应被加上网站图标。

## 8. 长文档 / 懒加载测试

打开同目录的 [long-list.md](long-list.md)，从上往下慢速滚动。靠近视口的链接才会加载图标；已缓存过的 origin 不应重复请求。

在本文件末尾追加新链接后重新预览，可验证动态新增链接也会被处理。
