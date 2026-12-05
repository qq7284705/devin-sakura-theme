# 樱夜少女 · Devin Sakura Theme

<p align="center">
  <img src="docs/images/preview-night.png" width="49%" alt="樱夜全景">
  <img src="docs/images/preview-girl.png" width="49%" alt="少女立绘">
</p>

<p align="center">
  <b>一行命令，把你的 Devin 桌面染成樱花夜色。</b><br>
  粉紫毛玻璃全局皮肤 + 动漫少女立绘，双击即用，随时一键还原。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-pink" alt="MIT">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-blueviolet" alt="Windows">
  <img src="https://img.shields.io/badge/node-%E2%89%A522-green" alt="Node 22+">
  <img src="https://img.shields.io/badge/%E6%94%B9%E5%8A%A8%E5%AE%89%E8%A3%85%E6%96%87%E4%BB%B6-%E9%9B%B6-lightgrey" alt="零改动">
</p>

> 本项目与 Cognition / Devin 官方无关，仅为个人美化用途的社区项目。

## 她能给你的

- **全局粉紫玻璃皮肤** —— 标题栏、侧栏、编辑器、标签页、状态栏，一整片半透明樱花色
- **动漫少女背景** —— 右侧边缘水印 + 聊天区立绘，不挡字、不挡点击
- **会呼吸的聊天气泡** —— 你的消息是粉紫渐变气泡，Devin 的回复是深蓝灰气泡
- **全套玻璃卡片** —— 工具卡片、命令输出、工作日志、表格，统一圆角玻璃质感
- **细节控狂喜** —— 粉紫光标、滚动条、选中高亮、徽章、输入框焦点光晕
- **换图自由** —— 双击选图，任何本地图片都能变成你的主题背景

## 三分钟上手

1. 装 Node.js 22+（`node --version` 能跑就行）
2. 复制 `theme.config.example.json` → `theme.config.json`，填上你的 Devin 主程序路径：

   ```json
   { "executablePath": "D:\\Devin\\Devin.exe" }
   ```

3. 正常退出所有 Devin 窗口，双击 `启动樱夜主题.cmd`
4. 看到 `[樱夜少女] 主题已注入` —— 开聊，启动窗口保持开着就好

## 换成自己的图

双击 `选择动漫背景图.cmd` 选一张本地图片：

- 存为 `background.png/.jpg/.jpeg/.webp/.avif/.svg` → 全局背景
- 存为 `chat-background.png` 等同名文件 → 聊天区立绘

图片只在本机编码进样式，不会上传。单张上限 25 MB。

## 配置项

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| `executablePath` | string | 无 | Devin 主程序绝对路径，必填 |
| `backgroundImage` | string | `""` | 全局背景图路径；留空自动找 `background.*` |
| `chatBackgroundImage` | string | `""` | 聊天背景图路径；留空找 `chat-background.*`，再回退全局图 |
| `backgroundOpacity` | number | `0.08` | 全局水印不透明度，0~1 |
| `backgroundPosition` | string | `right center` | 背景图位置 |
| `darkOverlay` | number | `0.25` | 暗色遮罩强度，0~0.95 |

## 玩腻了想还原

关掉主题启动的 Devin，用原来的快捷方式正常启动 —— 就回来了。
主题不碰安装目录，`argv.json` 的临时修改在调试接口就绪后立即恢复，`argv.json.sakura-backup` 仅用于异常退出后的自我修复。

## 项目结构

    devin-sakura-theme/
    ├─ loader.mjs              # 启动器：注入主题、管理调试端口、恢复配置
    ├─ live-apply.mjs          # 热更新：不重启 Devin 直接刷新样式
    ├─ verify.mjs              # 真实页面验收：气泡、卡片、背景、菜单
    ├─ theme.css               # 全部主题样式
    ├─ background.svg          # 全局背景（矢量动漫夜景）
    ├─ chat-background.svg     # 聊天背景（矢量动漫少女）
    ├─ choose-background.ps1   # 背景图选择器
    ├─ 启动樱夜主题.cmd
    ├─ 选择动漫背景图.cmd
    ├─ tools/                  # 开发调试脚本
    └─ docs/                   # 架构、使用、安全、FAQ、发布文档

## 自检

    node loader.mjs --check      # 只检查配置和资源，不启动 Devin
    node verify.mjs              # 对已注入的 Devin 做真实页面验收

## 安全

- 调试接口只绑定 `127.0.0.1` 随机端口，仅本机可达
- 不上传任何图片、配置或聊天内容
- 威胁模型详见 `docs/SECURITY.md`

## 运行要求

- Windows 10 / 11
- Devin 桌面客户端（Electron 架构；已在 Devin 1.141.2 上验证）
- Node.js 22+

## 贡献

Issue 和 PR 都欢迎，动手前看看 `CONTRIBUTING.md`。

## 许可证

MIT —— 随便改、随便发、随便商用，详见 `LICENSE`。
