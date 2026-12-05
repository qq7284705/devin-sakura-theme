# 贡献指南

感谢你愿意为 Devin Sakura Theme 做贡献。

## 提交 Issue

提交 Issue 时请尽量包含：

1. Devin 版本（标题栏或关于页可见）。
2. Windows 版本与 Node.js 版本。
3. 复现步骤：你做了什么、期望什么、实际看到什么。
4. 运行 `node loader.mjs --check` 的输出。
5. 如果涉及界面显示问题，运行 `node verify.mjs` 的输出；截图请确认不包含聊天隐私内容。

## 开发环境

    git clone <你的仓库地址>
    cd devin-sakura-theme
    cp theme.config.example.json theme.config.json
    # 编辑 theme.config.json 中的 executablePath
    node loader.mjs --check

## 修改主题样式

1. 样式统一写在 `theme.css`。
2. 修改后用 `node live-apply.mjs` 热更新到正在运行的主题模式 Devin。
3. 运行 `node verify.mjs` 做真实页面验收，不允许用合成 DOM 探针代替真实节点检查。
4. 如果修改了选择器，请同步更新 `verify.mjs` 中的断言与 `docs/ARCHITECTURE.md` 的说明。

## 提交 Pull Request

- 一个 PR 只做一件事：新特性、修复或文档分开提交。
- 提交前确保 `node loader.mjs --check` 与 `node verify.mjs` 通过。
- 在 PR 描述中说明动机、改动范围和验证结果。

## 代码约定

- Node.js 脚本使用 ESM（`.mjs`），不引入第三方依赖，只用 Node 内置模块。
- CSS 变量以 `--sakura-` 为前缀。
- 不要修改 Devin 安装目录；所有行为都要能通过正常启动官方快捷方式恢复。