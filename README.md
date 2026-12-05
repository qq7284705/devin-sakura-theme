# Devin Sakura Theme（樱夜少女）

Devin 桌面客户端的**非官方全局主题**。基于外置 CSS 注入，不修改 Devin 安装文件，随时可以完整恢复官方外观。

> 本项目与 Cognition / Devin 官方无关，仅为个人美化用途的社区项目。

## 效果一览

- 全局粉紫玻璃皮肤：标题栏、活动栏、侧栏、编辑器、标签页、面板、状态栏统一半透明风格
- 动漫少女背景：全局右侧边缘水印 + 聊天区底部中央立绘，不遮挡文字、不拦截点击
- 聊天气泡：用户消息为粉紫渐变气泡（右下尖角），助手消息为深蓝灰气泡（左下尖角）
- 消息内卡片：工具卡片、命令卡片、工作日志、表格统一为圆角玻璃卡片
- 菜单与浮层：File 等顶部菜单、快速打开、通知、提示框统一粉紫描边
- 细节：粉紫光标、滚动条、选中高亮、徽章、按钮、输入框焦点光晕

## 运行要求

- Windows 10 / 11
- Devin 桌面客户端（Electron，Windsurf / VS Code 架构；已在 Devin 1.141.2 上验证）
- Node.js 22 或更高版本（用到全局 `WebSocket` 与 `fetch`）

## 快速开始

1. 安装 Node.js 22+，确认 `node --version` 可用。
2. 复制 `theme.config.example.json` 为 `theme.config.json`。
3. 编辑 `theme.config.json`，把 `executablePath` 改成你本机的 Devin 主程序路径，例如：

       {
         "executablePath": "D:\\Devin\\Devin.exe"
       }

4. 正常退出所有 Devin 窗口（保存未保存的工作）。
5. 双击 `启动樱夜主题.cmd`。
6. 看到 `[樱夜少女] 主题已注入` 后使用 Devin，期间保持启动窗口开启。

## 更换背景图

双击 `选择动漫背景图.cmd`，在弹出的文件对话框里选择本机图片：

- 全局背景：保存为 `background.png` / `.jpg` / `.jpeg` / `.webp` / `.avif` / `.svg`
- 聊天背景：保存为 `chat-background.png` 等同名变体

图片只在本机读取并编码进样式，不会上传。单张不超过 25 MB。

## 配置说明

`theme.config.json` 全部字段：

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `executablePath` | string | 无 | Devin 主程序绝对路径，必填 |
| `backgroundImage` | string | `""` | 全局背景图路径；留空自动找 `background.*` |
| `chatBackgroundImage` | string | `""` | 聊天背景图路径；留空自动找 `chat-background.*`，再回退到全局图 |
| `backgroundOpacity` | number | `0.08` | 全局水印不透明度，0 到 1 |
| `backgroundPosition` | string | `right center` | 背景图位置 |
| `darkOverlay` | number | `0.25` | 暗色遮罩强度，0 到 0.95 |

## 恢复官方外观

- 关闭由主题启动器打开的 Devin。
- 用原来的 Devin 快捷方式正常启动即可。

主题不写入安装目录。运行时对 `argv.json` 的临时修改会在调试接口就绪后立即恢复；`argv.json.sakura-backup` 备份仅用于异常退出后的自我修复。

## 目录结构

    devin-sakura-theme/
    ├─ loader.mjs              # 启动器：注入主题、管理调试端口、恢复配置
    ├─ live-apply.mjs          # 热更新：不重启 Devin 直接刷新样式
    ├─ verify.mjs              # 真实页面验收：气泡、卡片、背景、菜单
    ├─ theme.css               # 全部主题样式
    ├─ theme.config.example.json
    ├─ background.svg          # 全局背景（矢量动漫夜景）
    ├─ chat-background.svg     # 聊天背景（矢量动漫少女）
    ├─ choose-background.ps1   # 背景图选择器
    ├─ 启动樱夜主题.cmd
    ├─ 选择动漫背景图.cmd
    ├─ tools/                  # 开发调试脚本（DOM 检查、菜单测试、截图）
    └─ docs/                   # 架构、使用、安全、FAQ、发布文档

## 自检与验证

开发或修改主题后运行：

    node loader.mjs --check      # 只检查配置和资源，不启动 Devin
    node verify.mjs              # 对已注入的 Devin 做真实页面验收

更多调试脚本见 `tools/README` 说明与 `docs/USAGE.md`。

## 安全说明

- 调试接口只绑定 `127.0.0.1` 随机端口，仅本机可访问。
- 不会在后台上传任何图片、配置或聊天内容。
- 详细模型见 `docs/SECURITY.md`。

## 贡献

欢迎提交 Issue 和 Pull Request，请先阅读 `CONTRIBUTING.md` 与 `CODE_OF_CONDUCT.md`。

## 许可证

MIT License，详见 `LICENSE`。你可以自由修改、分发和商用；如果改用其他许可证，请替换 `LICENSE` 并更新本节的说明。