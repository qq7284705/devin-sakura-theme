# 使用指南

本文档详细介绍安装、配置、使用和故障恢复。

## 安装

1. 确认系统为 Windows 10 / 11。
2. 安装 Node.js 22 或更高版本。
3. 克隆或下载本项目到任意目录。
4. 复制 `theme.config.example.json` 为 `theme.config.json`。
5. 编辑 `theme.config.json`，把 `executablePath` 改成你本机的 Devin 主程序路径。

## 启动主题

1. 保存并正常退出所有 Devin 窗口。
2. 双击 `启动樱夜主题.cmd`。
3. 看到 `[樱夜少女] 主题已注入` 后使用 Devin。
4. 保持启动窗口开启；关闭启动窗口会退出主题。

如果检测到 Devin 已在运行，启动器会退出并要求你先关闭客户端。它不会强制结束进程，避免丢失未保存内容。

## 更换背景

双击 `选择动漫背景图.cmd`，选择本机图片即可。支持 PNG、JPG、JPEG、WebP、AVIF、SVG，单张不超过 25 MB。

- 文件名 `background.*`：全局背景
- 文件名 `chat-background.*`：聊天背景（优先级高于全局背景）

图片只在本机读取并编码进样式，不会上传。

## 配置

`theme.config.json`：

- `executablePath`：Devin 主程序绝对路径。
- `backgroundImage`：全局背景图路径，留空自动找 `background.*`。
- `chatBackgroundImage`：聊天背景图路径，留空自动找 `chat-background.*`，再回退到全局图。
- `backgroundOpacity`：全局水印不透明度，建议 0.05 到 0.15。
- `backgroundPosition`：背景位置，默认 `right center`。
- `darkOverlay`：暗色遮罩，默认 0.25；文字不清时调大。

## 恢复官方外观

关闭由主题启动器打开的 Devin，然后用原来的快捷方式正常启动即可。

## 故障排查

### 主题没有生效

确认你是用 `启动樱夜主题.cmd` 打开的 Devin，而不是官方快捷方式。主题进程退出后，新打开的 Devin 不会自动注入。

### File 菜单点不开

检查 `theme.css` 是否给 `.context-view` 这类全屏菜单事件容器设置了背景或 `backdrop-filter`。本主题已修复该问题；如果你修改过相关规则，请恢复。

### 背景看不到

1. 运行 `node loader.mjs --check`，确认背景图已加载。
2. 确认 `theme.config.json` 的 `backgroundOpacity` 不是 0。
3. 确认聊天水印是居中显示，而不是偏右或被裁掉。
4. 如果你刚更换背景图，正常关闭 Devin 并重新用主题启动器打开。

### 启动器被强制结束后配置残留

加载器会写入 `argv.json.sakura-backup`。如果异常退出后 `argv.json` 仍包含 Sakura 标记，下次启动会自动用备份修复。

### Devin 更新后样式失效

Devin 更新可能调整 DOM 属性或界面结构。先运行 `node verify.mjs` 定位是气泡、卡片还是背景失效，再更新 `theme.css` 中对应的选择器。不要直接修改客户端安装文件。