# 发布指南

本文档说明如何把本项目发布到 GitHub。

## 发布前检查

1. 确认 `node loader.mjs --check` 通过。
2. 确认 `node verify.mjs` 通过（需要主题模式 Devin 正在运行）。
3. 确认 `git status` 没有未跟踪的隐私文件：`runtime.json`、`qa-*.png`、`*.log`。
4. 确认 `theme.config.example.json` 中是占位路径，不包含你的本机绝对路径。
5. 更新 `CHANGELOG.md`。

## 首次发布

    git init
    git add .
    git commit -m "feat: initial release"
    git branch -M main
    git remote add origin <你的仓库地址>
    git push -u origin main

## 发布版本

    git tag -a v0.1.0 -m "v0.1.0"
    git push origin v0.1.0

然后在 GitHub Releases 页面填写发布说明，并附上：

- 简短的功能摘要。
- 运行要求（Windows、Devin 版本、Node.js 22+）。
- 安装与使用步骤。
- 已知限制。

## 截图规范

- 截图放入 `docs/screenshots/`。
- 不要包含聊天内容、文件路径、账号、Token 或任何隐私信息。
- 上传前用 `node capture-screen.mjs` 或 `qa-background-only.mjs` 生成截图后人工检查。

## 版本号约定

- 主版本：不兼容变更。
- 次版本：新功能或大范围样式更新。
- 修订号：修复与小调整。