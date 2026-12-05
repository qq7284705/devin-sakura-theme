# Changelog

本项目的所有重要变更都会记录在此文件中。

格式参考 Keep a Changelog，版本号遵循语义化版本（SemVer）。

## [0.1.0] - 2026-12-05

### 新增

- 外置主题加载器 `loader.mjs`：临时写入官方 `argv.json` 的 `remote-debugging-port`，调试接口就绪后立即恢复官方配置。
- 全局粉紫玻璃皮肤：标题栏、活动栏、侧栏、编辑器、标签页、面板、状态栏、菜单、快速打开、通知与提示层。
- Devin 聊天区真实气泡：基于 `data-testid="transcript-user-message"` / `transcript-agent-message` 与 `data-message-author` 的用户/助手气泡。
- 消息内卡片统一美化：工具卡片、命令卡片、工作日志、表格、徽章与按钮。
- 双背景资源：全局 `background.svg` 与聊天 `chat-background.svg` 矢量动漫插画。
- 背景图选择器 `choose-background.ps1` 与「选择动漫背景图」快捷入口。
- 热更新脚本 `live-apply.mjs` 与真实页面验收脚本 `verify.mjs`。
- 开发调试工具集 `tools/`：DOM 检查、菜单测试、截图与背景渲染测试。

### 修复

- `ELECTRON_RUN_AS_NODE=1` 导致 Devin 子进程被当成 Node 进程直接退出。
- 对 `.context-view` 全屏菜单事件容器设置背景导致顶部 File 菜单无法点击。
- 聊天气泡使用合成探针造成假验收，改为真实消息节点验收。
- 整屏背景图遮挡聊天操作，改为右下角居中小水印并禁用指针事件。