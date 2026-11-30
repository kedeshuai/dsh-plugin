# dsh-plugin-whitebox-testing

DSH 插件：嵌入式 C 白盒测试工作流 + 控制逻辑学习助手。把「跑测试、看覆盖率、读代码逻辑」变成在 DSH 里点几下就能做的事。

## 提供什么

- **白盒测试技能**（`skills/whitebox-testing/`）：对 AI 说"对某模块做白盒测试"，它按标准流程产出结构分析、测试用例、测试脚本、覆盖率报告、执行记录、汇总报告，外加一份**控制逻辑学习手册**（帮你读懂代码、对照功能书/更改单改逻辑）。
- **边栏配置面板**：左栏底部一键打开，按钮选目录、自动识别源码、点选模块、点选门禁阈值，不手写配置。
- **一键脚本** `wb.py`：`new` 生成测试骨架 / `run` 跑用例 / `gate` 全量回归+覆盖率门禁 / `cases` 列用例 / `vg` 环复杂度。
- **更改单定向测试**：贴飞书更改单链接或对比截图，产出针对更改点的定向用例与报告。

## 安装

任选其一：

1. **DSH 插件市场**（推荐）：Plugins 页搜索 "whitebox" 安装。
2. **GitHub Release**：从 [Releases](https://github.com/kedeshuai/dsh-plugin/releases) 下载 `.tgz`，`dsh plugin add <tgz 路径>`。
3. **本地开发**：`dsh plugin add file:D:\Work\white-test\dsh-plugin-whitebox-testing`（改代码后 remove→install 重装生效）。

## 使用（三步）

### 第 1 步：打开配置面板

重启 DSH → 左栏**最底部**（Settings 齿轮旁）点「白盒测试配置」图标 → 弹出配置面板。Plugins 页里也有同款表单。

### 第 2 步：选项目目录，自动识别

1. 点「选择目录」按钮，选中你的**项目总工程目录**（弹窗取消可手输路径）。
2. 点「自动识别」——自动填好源码根目录、头文件目录、覆盖率标记，并列出检测到的模块。
3. 点选本次要测的**模块**（chips 多选）。

### 第 3 步：选模式，保存

两种测试模式二选一：

| 模式 | 什么时候用 | 配置什么 |
| --- | --- | --- |
| **全项目测试** | 首次建测试 / 版本回归 | 模块多选 + 行/分支覆盖率门禁（−/＋ 点击调） |
| **更改点测试** | 改了某处功能，只验证更改点 | 贴飞书更改单链接或写变更点（一行一个"改前 → 改后"）+ 选目标模块 |

点「保存」→ 配置写入 `<工作区>/whitebox.config.json`。点「打开配置文件」可直接看结果。

### 然后跟 AI 说一句话

- 全项目：**"对选中的模块做白盒测试"**
- 更改点：**"按更改单做变更点测试"**

AI 会按技能流程执行并产出报告文档。

## 命令行（可选）

```
python <技能目录>/scripts/wb.py new <源码路径> [用例名]   # 生成测试骨架
python <技能目录>/scripts/wb.py run                      # 跑全部套件
python <技能目录>/scripts/wb.py run test_xxx             # 跑指定套件
python <技能目录>/scripts/wb.py gate                     # 全量回归 + 覆盖率门禁（CI 可用）
python <技能目录>/scripts/wb.py cases                    # 列出全部测试用例
```

配置自动从 `whitebox.config.json` 读取（也可用 `--config` 指定）。

`gate` 的输出可信度保障：只统计**本次运行新生成**的 `.gcov`（上次构建残留一律拒报）；失败会分类标注「断言失败 / 编译失败 / 环境(权限)失败 / 执行失败」并透传 build_run 的报错尾部。退出码：`0` 通过、`1` 断言或门禁不达标、`2` 编译/链接失败、`4` 环境（沙箱/权限）失败。

## 环境要求

- Windows + MSYS2 ucrt64 GCC（或任意 GCC/gcov，面板里可指定路径）。
- 被测代码为可移植 C（或在 harness 模板里补桩）。

## 实证

方法论与脚本已在实际嵌入式 C 固件工程上完整走通：多模块、数百个测试用例全绿，行/分支覆盖率达验收线，发现并分级数十处缺陷。

## 提交插件市场（awesome-dsh-plugin）

已收录：[awesome-dsh-plugin 条目](https://github.com/kedeshuai/dsh-plugin)。条目源在 `docs/marketplace-entry.yml`。

## License

MIT
