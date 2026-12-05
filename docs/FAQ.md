# 常见问题（FAQ）

## 为什么主题没有生效？

最常见的原因是用了官方快捷方式启动 Devin。主题模式必须通过 `启动樱夜主题.cmd` 启动。

## 为什么 File 菜单点不开？

如果 `.context-view` 这类全屏菜单事件容器被设置了背景或 `backdrop-filter`，菜单点击会被拦截。本主题已修复该问题；如果你修改过相关规则，请恢复。

## 为什么聊天气泡没有变化？

确认验收脚本使用的是真实消息节点，而不是合成探针。真实节点为：

- `data-testid="transcript-user-message"` + `data-message-author="user"`
- `data-testid="transcript-agent-message"` + `data-message-author`

## 为什么背景图看不到？

1. 确认用主题启动器打开 Devin。
2. 运行 `node loader.mjs --check` 确认背景图已加载。
3. 确认 `backgroundOpacity` 不是 0。
4. 聊天水印设计为底部居中小立绘，不是整屏背景；不要期待它铺满聊天区。

## 为什么背景太显眼或太淡？

调整 `theme.config.json` 的 `backgroundOpacity` 与 `darkOverlay`：

- 更淡：降低 `backgroundOpacity`。
- 更护眼：提高 `darkOverlay`。

## 为什么我改完 CSS 后界面没变？

如果你正在使用主题模式 Devin，运行：

    node live-apply.mjs

不要重启 Devin，也不要重复开启动器。

## 为什么强制结束启动器后配置好像坏了？

加载器会在下次启动时读取 `argv.json.sakura-backup` 自动修复。你不需要手动改配置。

## Devin 更新后主题失效怎么办？

运行 `node verify.mjs` 定位失效范围，更新 `theme.css` 中对应的选择器，然后 `node live-apply.mjs` 热更新。不要修改安装目录。

## 可以上传自己的背景图吗？

可以。双击 `选择动漫背景图.cmd` 选择本机图片即可。图片只在本机读取，不会上传。仓库不会包含你的图片。