# 架构说明

本文档描述 Devin Sakura Theme 的技术架构与关键设计决策。

## 总览

Devin 桌面客户端是 Electron 应用，界面基于 Windsurf / VS Code 的 Workbench 架构。主题通过外置加载器注入 CSS，不修改安装目录中的任何文件。

    用户双击「启动樱夜主题.cmd」
            │
            ▼
    loader.mjs（Node.js 22+）
            │
            ├─ 1. 检测 Devin 主进程是否已运行（已运行则退出并提示）
            ├─ 2. 临时写入 argv.json 的 remote-debugging-port（官方支持的配置项）
            ├─ 3. 启动 Devin，子进程环境中移除 ELECTRON_RUN_AS_NODE
            ├─ 4. 等待本地调试接口就绪后立即恢复 argv.json
            ├─ 5. 通过 CDP（Chrome DevTools Protocol）注入 theme.css
            │     ├─ Page.addScriptToEvaluateOnNewDocument（新文档自动注入）
            │     ├─ Runtime.evaluate（当前文档立即注入）
            │     └─ Target.setAutoAttach（覆盖 page / iframe 目标）
            └─ 6. 监听进程退出与 Ctrl+C，优雅恢复样式和配置

## 关键设计

### 为什么用 argv.json 而不是命令行参数

直接给 Devin.exe 传 `--remote-debugging-port` 时，客户端会自行重新拉起主进程，新进程不保留该参数。`argv.json` 是 VS Code 系客户端官方支持的持久参数文件，写入后由客户端自己应用，重启后仍然生效。加载器只写入端口，接口就绪后立即恢复原文件。

### 为什么移除 ELECTRON_RUN_AS_NODE

当前终端如果带有 `ELECTRON_RUN_AS_NODE=1`，Electron 会把 Devin 当成普通 Node 进程直接退出。加载器只清理子进程环境变量，不改系统环境。

### 为什么用真实 DOM 验收

合成探针（创建一个带 `data-message-bubble` 的临时节点）会造成假通过。真实验收只检查当前页面已有的消息节点：

- 用户消息：`data-testid="transcript-user-message"` + `data-message-author="user"`
- 助手消息：`data-testid="transcript-agent-message"` + `data-message-author`
- 聊天卡片：`data-testid^="transcript-shell-card"`、`transcript-worklog-row`、`slot="table-chrome"` 等

### 为什么把背景降级为伪元素水印

整屏背景图会遮挡聊天内容、降低可读性，并在 `group/pane-surface` 这类隐藏容器上造成背景不可见。最终方案：

- `.monaco-workbench::before`：全局右侧边缘水印，`pointer-events: none`，`z-index: 0`
- `.devin-app-root::before`：聊天区底部居中小立绘，`pointer-events: none`，内容层 `z-index: 1`
- 其他面板恢复为半透明玻璃色，保证文字可读

### 为什么绝不修改 `.context-view`

`.context-view` 是 VS Code 系客户端的全屏菜单事件容器。给它设置背景或 `backdrop-filter` 会让顶部 File 等菜单无法点击。菜单样式只能作用于 `.monaco-menu` / `.monaco-menu-container` 这类真正的菜单容器。

## 样式注入的生命周期

1. 启动时：`Page.addScriptToEvaluateOnNewDocument` 注册持久注入脚本。
2. 已打开页面：`Runtime.evaluate` 立即注入。
3. 新 iframe / page 目标：`Target.setAutoAttach` 自动附着后注入。
4. 样式变更：`live-apply.mjs` 直接替换 `#sakura-devin-theme` 的 textContent。
5. 退出时：`window.__sakuraDevinThemeRestore?.()` 移除样式；加载器恢复 argv.json。

## 目录职责

- `loader.mjs`：进程检测、argv.json 临时写入与恢复、CDP 注入、生命周期管理。
- `live-apply.mjs`：热更新当前已注入的 Devin 页面。
- `verify.mjs`：真实页面验收，硬性断言气泡、卡片、背景、菜单、水印对齐。
- `theme.css`：全部样式，含真实选择器与全局玻璃皮肤。
- `tools/`：开发期诊断脚本，不属于运行时必需文件。