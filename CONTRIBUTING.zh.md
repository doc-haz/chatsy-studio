# 为 CHATSY STUDIO 做贡献

[English](CONTRIBUTING.md) | 中文

感谢你参与贡献。CHATSY STUDIO 是一个独立的、本地优先的 AI 工作站，源自 Cherry Studio 2.2.8，并以 **AGPL-3.0-or-later** 分发。本指南取代继承自上游的贡献说明，并描述 CHATSY 的工作流程。

参与贡献即表示你同意你的贡献以 **AGPL-3.0-or-later** 授权，并同意保留上游许可证、版权声明和署名。请使用 `git commit -s` 签署提交（`Signed-off-by:` / Developer Certificate of Origin）。

## 基本规则

- **绝不提交或粘贴凭据、API 密钥、令牌、私钥、`.env` 文件、个人数据、未经审查的日志或 `chatsy-data` 配置文件**到代码、Issue、Pull Request、提交信息或讨论中。
- **私下报告安全漏洞**：按照 [SECURITY.md](SECURITY.md) 的说明通过 GitHub Security Advisories 报告。不要创建包含漏洞利用细节的公开 Issue。
- **保留上游署名和许可证。** 不要删除 AGPL 声明、`LICENSE`、`THIRD_PARTY_NOTICES.md`、Electron/Chromium 声明或第三方许可证文件。不要将 Cherry Studio 品牌、截图、网站内容或 CherryHQ/CherryAI 商业链接作为 CHATSY STUDIO 身份使用。
- **遵守 CHATSY 视觉标识。** 官方母版 `resources/chatsy-branding/master/chatsy-studio-icon-master.png` 已冻结；未经明确的所有者授权不得修改或重新设计。使用 `pnpm chatsy:branding:generate` 和 `pnpm chatsy:branding:check`；不要手工编辑生成的品牌资产。
- **坚持 ALWAYS PORTABLE 与 PRIVACY FIRST。** 不要在官方发行版中加入安装器、注册表写入、全机路径、隐藏自动更新、遥测、静默网络调用或托管商业提供商回退。远程目录需要明确同意。
- **不要扩大已冻结的 v1.0.0 范围。** 参见 [ROADMAP.md](ROADMAP.md)。除非所有者另行授权，新功能进入 post-v1.0.0 待办列表；必要的安全、稳定性或兼容性修复优先处理。
- **上游变更必须审计。** 任何受 Cherry Studio 上游启发的变更都必须遵循 [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md)，分类为 **ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED**，保留许可证，并且绝不自动合并。参见最新结论 [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md)。
- **工作流/安全治理。** 官方仓库是公开的，且仓库级 GitHub Actions **已禁用**。四个 `chatsy-*.yml` 工作流存在于 `.github/workflows/` 但**未激活**；不要启用发布，也不要运行继承的上游工作流。25 个继承工作流已隔离在 `.github/workflows-disabled/upstream/`，SHA-256 哈希已核验（见 [docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md)）；未经所有者明确授权，不得移回或重新启用，不得推送标签、发布版本、更改仓库设置/可见性或激活工作流。参见 [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md) 与 [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md)。
- 在所有项目空间中遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 环境

- Node **26.15.1**（`engines: >=26.15.1 <27`；参见 `.node-version`）。
- pnpm **12.6.0**（已在 `packageManager` 固定；建议执行 `corepack enable`）。
- 开发使用 Windows 11 x64 或 Ubuntu Linux x64。Linux 打包还需要 Docker 和系统库；参见 [docs/dev/contrib/linux-packaging.md](docs/dev/contrib/linux-packaging.md) 与 [docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md)。
- 未经所有者授权，不要安装系统软件包或更改机器防护设置。

```bash
corepack enable
pnpm install --frozen-lockfile
```

## 分支与 Pull Request

仓库分支模型（当前公开状态）：

- `main` 是公开的默认分支；变更只能通过所有者批准的提交或 Pull Request 进入。
- 维护者在获得所有者授权并发布时，可以使用集成分支/开发分支（例如 `chatsy-development`）；不要假定未发布的远程分支存在。
- 从 `main` 创建主题分支（例如 `docs/...` 或 `fix/chatsy-...`），并**以 `main` 为目标**创建 Pull Request，除非所有者明确要求其他目标分支。
- 不要强推共享分支；未经审查不要合并自己的 PR；不要发布版本或推送标签。
- 保持变更聚焦且可审查。将产品变更、文档和 CI/CD 变更拆分为独立的提交/PR。不要把无关重构与修复混在一起。
- 避免干扰其他贡献者正在进行的合并分支或工作树；必要时等待所有者协调后再开展本项工作。

## 必需检查

在本地运行与你的变更相关的检查，并**只报告实际执行过的证据**。典型验证集：

```bash
pnpm typecheck:node
pnpm typecheck:web
pnpm build
pnpm exec oxlint --deny-warnings
pnpm exec oxfmt --check .
git diff --check
pnpm chatsy:branding:check
pnpm chatsy:i18n:check
pnpm chatsy:providers:check
pnpm chatsy:version:check
pnpm docs:check            # when docs changed
```

测试：

```bash
pnpm test                  # full suite; run on Linux/CI where bash is available
pnpm exec vitest run --project main|renderer|shared|scripts <paths>   # targeted suites
pnpm test:e2e              # when applicable and authorized
```

说明：

- `release-workflow` 测试需要 `bash`，Windows 默认不可用。请在 Ubuntu 或兼容环境中运行完整测试套件；不要把环境失败掩盖为功能回归。
- `pnpm chatsy:artifacts:check` 验证暂存/打包的 CHATSY 产物树。便携打包：`pnpm chatsy:portable:build`，然后运行 `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`。
- 如果没有运行某项检查或测试，不要声称它已通过。请明确记录环境相关失败。

## 特定变更要求

- **文档：** 新的根目录/规划文档不使用 `docs/dev/` frontmatter，但必须保持内部链接有效并通过 `pnpm docs:check`。除非你的变更遵循相关规则，否则不要编辑 `docs/dev/` 的治理规则或 EN/ZH 配对规则；请先阅读 `docs/dev/` 下的文档治理参考。将继承的 `docs/website/` 内容标记为上游内容，而非 CHATSY 文档。
- **品牌：** 只能通过生成器脚本修改生成的资产；未经所有者批准绝不要修改母版。绝不要重新引入 Cherry 资产。
- **i18n：** 新的西班牙语字符串必须保留 UTF-8/Unicode 完整性及 es-MX 术语；运行 `pnpm chatsy:i18n:check`。
- **提供商：** 不要添加托管商业默认值或隐藏回退路由；更新验证说明并运行 `pnpm chatsy:providers:check`。
- **打包/发布：** 不要添加机密或发布产物；GitHub Actions 已禁用，发布只能通过所有者批准的流程准备为**草稿（Draft）**。仅通过已批准流程更新清单/校验和。参见 [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) 与 [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md)。
- **上游集成：** 附上审计摘要，包含分类、对品牌、ALWAYS PORTABLE、Native Updater、Profile Manager、Linux 兼容性和许可证署名的影响，以及给 EXTRA 的集成说明（参见 [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md)）。

## 提交与 Pull Request

- 使用清晰、聚焦的提交信息，遵循现有风格，例如 `fix(chatsy): ...`、`feat(chatsy): ...`、`docs(chatsy): ...`、`test(chatsy): ...`。
- 包含 `Signed-off-by:`（`git commit -s`）。
- Pull Request 描述应说明变更前后、原因、验证方式（实际运行的命令与结果）、安全/隐私影响、破坏性变更和发布说明。使用仓库 PR 模板。
- 适用时用 `Fixes #<number>` 引用 Issue。
- 只包含来自真实 CHATSY STUDIO 构建、使用测试数据且不含个人信息的截图；不要使用模型图、伪造截图或 Cherry Studio 截图。

## 报告 Issue

- 使用 `.github/ISSUE_TEMPLATE/` 下的 Issue 模板。
- 先搜索现有 Issue；根据需要选择 bug、feature、question 或其他表单。
- 如果使用打包构建，请包含版本、产物文件名和 SHA-256、平台、复现步骤和已脱敏日志。绝不附上凭据、个人数据或 `chatsy-data`。
- 安全问题必须使用私下 advisory 渠道，而不是公开 Issue。

## 许可证与署名

CHATSY STUDIO 以 **AGPL-3.0-or-later** 分发（参见 [LICENSE](LICENSE)）。上游 Cherry Studio 2.2.8 的署名及第三方许可证保留在 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 和 [LICENSES.md](LICENSES.md) 中。公开仓库 <https://github.com/doc-haz/chatsy-studio> 提供相应源代码。不要添加许可证不兼容或缺少声明的依赖或资产。法律审查 **N-07** 仍在等待中；许可证问题请提交给所有者。
