# dsh-plugin-whitebox-testing — 插件描述文档

> 嵌入式 C 代码白盒测试标准化工作流插件（DSH 技能插件）。
> 本文档描述插件的背景、功能、目录结构、安装方式、使用方式与测试方法论。

---

## 1. 背景

### 1.1 解决什么问题

嵌入式 C 固件（MCU 目标、IAR/Keil 等交叉工具链）的代码有三个长期痛点：

1. **测试依赖板卡**：传统做法必须烧录到目标板上运行，环境搭建慢、无法自动化、无法进 CI；
2. **理解代码靠口口相传**：控制逻辑散落在几千到几万行 C 代码里，新接手的工程师对照"功能书/更改单"改代码时，找不到"条件 → 行为"的映射关系；
3. **改动没有回归保护**：改一处逻辑后不知道影响了哪些路径，凭经验测试，漏测风险高。

### 1.2 插件的思路

把白盒测试从"板卡上的黑盒点检"变成**宿主机上的可重复实验证据链**：

- 用 **GCC + gcov 在 PC 上编译被测模块**，桩掉硬件层（GPIO/UART/ADC/Flash/看门狗），即可快速、反复地遍历函数的条件路径；
- 用**结构分析**（环复杂度、独立路径）+ **覆盖率闭环**（行/分支覆盖 + 逐条归因）证明"测过了什么、没测什么"；
- 把测试过程中对代码的理解沉淀成**控制逻辑学习手册**（条件路径表：条件 → 行为 → 行号 → 功能书变更落点），让"做测试"的过程同时成为"学代码"的过程。

### 1.3 双目标产出

| 目标 | 产出 |
|---|---|
| **证明** | 测试过程与覆盖率的证据链：结构分析、用例表、执行记录、覆盖率报告、缺陷清单 |
| **学会** | 控制逻辑学习手册：每模块的功能定位、运行流程、条件路径表、状态变量清单、对照练习 |

### 1.4 实证

方法论与脚本已在实际嵌入式 C 固件工程上完整走通：多模块、数百个测试用例全绿，行/分支覆盖率达验收线（行 ≥85%、分支 ≥80%），发现并分级数十处缺陷；`wb.py gate` 端到端通过。

---

## 2. 功能总览

插件由四部分组成：**方法论（技能）** + **工具脚本** + **测试 harness 模板** + **DSH 界面（配置面板）**。

### 2.1 技能：`skills/whitebox-testing/SKILL.md`

被 DSH 自动发现。对 DSH 说「对某模块做白盒测试」「更新代码后回归验证」「通过测试理解代码控制逻辑」等，即按 P0~P7 标准流程执行：

| 阶段 | 内容 |
|---|---|
| P0 范围界定 | 确认范围/交付物清单/格式；小模块可先试点再铺开 |
| P1 结构分析 | 运行流程全景（带行号）、函数清单、环复杂度 V(G)、独立路径；识别三类特殊结构（注释禁用代码/空壳模块/#if 裁剪） |
| P2 测试 harness | 三类打桩 + 两个白盒技巧（详见 §5） |
| P3 用例设计 | 五级优先级：冒烟→分支真假→独立路径→边界/饱和/回绕→缺陷锁定用例 |
| P4 实现执行 | `wb.py new` 生成骨架 → 填用例 → `run` → `gate`；每发现缺陷记 fragment 并固化锁定用例 |
| P5 覆盖率闭环 | 主测口径为准；残余未覆盖边逐条归因（死分支/防御判空/漏测/不可安全测试） |
| P6 缺陷分级 | [高]功能失效/崩溃/数据丢失；[中]异常工况错误/不可重入/与注释不一致；[低]命名/注释/硬编码 |
| P7 文档交付 | 7 件标准文档（详见 §6） |

另附**更改单驱动的变更点测试流程**、**环境坑清单**（6 条）与**增量回归 5 步**（代码更新时的回归流程）。

### 2.2 工具脚本：`skills/whitebox-testing/scripts/`

| 脚本 | 功能 |
|---|---|
| `wb.py` | 测试驱动入口：`new`（生成 test/stub 骨架并注册）/ `run`（跑套件）/ `gate`（全量回归+覆盖率门禁，CI 非零退出）/ `cases`（列用例清单）/ `vg`（环复杂度表） |
| `build_run.py` | 构建 + 执行 + gcov：宿主机 GCC `--coverage`，per-source 单独编译防 .gcno 重名，自动挂载 stub，跑完产出 .gcov |
| `coverage_report.py` | gcov 聚合报告：行/分支命中数与百分比，输出 markdown |
| `cyclomatic.py` | 扩展 McCabe 环复杂度：按函数统计判定节点（if/else-if/for/while/case/&&/\|\|/?:），输出 markdown 表，V(G)>10 列重点 |
| `wbconfig.py` | `whitebox.config.json` 加载器（被以上脚本共用），多项目复用零改动 |

### 2.3 测试 harness 模板：`skills/whitebox-testing/templates/harness/`

| 文件 | 用途 |
|---|---|
| `test_framework.h` | 极简测试框架：`TEST/CHECK/CHECK_EQ/CHECK_NE/RUN_TEST/TEST_SUMMARY` 宏，用例 ID 命名规范 |
| `hwlog.h` | 硬件调用记录器：GPIO/UART/ADC/Flash/喂狗调用记入事件队列，可断言调用序列与次数；返回值可编程（模拟 ADC 值、写失败等） |
| `hc32_ll.h.example` | MCU 设备驱动库桩头文件示例（只声明被用到的类型/函数，按目标芯片的驱动头改名适配） |
| `stubs_hw.c.example` | 硬件 API 桩实现示例（输出锁存、调用记录、可编程返回值） |

### 2.4 DSH 界面（web 端）

| 入口 | 说明 |
|---|---|
| 左栏底部（Settings 旁）"白盒测试配置"按钮 | 打开配置面板：「选择目录」选项目总工程目录 →「自动识别」自动填源码根/头文件/覆盖率标记并列模块；模式二选一（全项目测试=模块多选+覆盖率门禁步进器 / 更改点测试=飞书链接+变更点+目标模块）；保存/重读/打开配置文件 |
| Plugins 页本插件卡片 | 内嵌同一配置表单 |
| 宿主路由 `GET/POST /whitebox/config`、`POST /whitebox/detect`、`POST /whitebox/pick-dir` | 配置读写、目录树自动识别（源码根/头文件/模块）、原生目录选择弹窗（Windows）均走宿主侧（带 loopback + 同源信任栅栏，外部请求一律拒绝），配置存放在工作区 `whitebox.config.json`，浏览器端不接触敏感信息 |

---

## 3. 目录结构

### 3.1 插件包目录（本仓库）

```
dsh-plugin-whitebox-testing/
├── package.json                  # dsh.bundle/clean 声明、./client export、files 白名单
├── cordis.patch.yml              # 插件注册（insert id/name）
├── index.js                      # 宿主半：/whitebox/config|detect|pick-dir 路由 + 配置状态
├── client.js                     # 浏览器半：边栏按钮 + 双模式配置面板（懒加载 CJS 协议）
├── README.md                     # 快速说明
├── docs/
│   ├── DESCRIPTION.md            # 本文档（详细功能描述）
│   └── marketplace-entry.yml     # 插件市场投稿条目草稿
└── skills/
    └── whitebox-testing/
        ├── SKILL.md              # 方法论（P0~P7 + 更改单变更点测试 + 环境坑 + 增量回归）
        ├── scripts/              # wb.py / build_run.py / coverage_report.py / cyclomatic.py / wbconfig.py
        ├── templates/harness/    # test_framework.h / hwlog.h / 两个 .example 桩示例
        └── templates/change-order-test.md  # 更改单变更点测试报告模板
```

### 3.2 使用后生成的工作目录（被测工程内）

```
<被测工程根>/
├── whitebox.config.json          # 项目配置（唯一需要手工/面板填写的文件）
├── whitebox-test/                # test_root（名称可配）
│   ├── harness/                  # 由模板拷入并按芯片适配的测试 harness
│   ├── tests/                    # test_<mod>.c 测试文件（用例主体）
│   ├── stubs/                    # stub_<mod>.c 跨模块全局桩
│   ├── scripts/                  # suites.json（套件注册表）
│   └── build/                    # 编译产物、.gcov、报告（可再生，勿入库）
└── test-docs/                    # 7 件交付文档（详见 §6）
```

---

## 4. 安装方式

**要求**：Node.js ≥ 22.19；DSH（DeepSeek Harness）桌面/web 客户端。

### 方式一：从仓库安装（推荐）

```sh
dsh plugin add https://github.com/kedeshuai/dsh-plugin
# 或在 DSH 内用 plugin_manager 安装本地目录 / Release tarball
```

安装后 DSH 自动发现 `skills/whitebox-testing` 技能；web 端出现两个配置入口（§2.4）。

### 方式二：从 Release tarball 安装

仓库 [Releases](https://github.com/kedeshuai/dsh-plugin/releases) 提供 `dsh-plugin-whitebox-testing-<版本>.tgz`（npm `package/` 布局），用 plugin_manager 指向该 tarball 即可安装。

### 方式三：本地开发安装

仓库克隆到本地后以 `file:` 方式安装。**注意**：本地版是打包副本（非链接），改了源码须 remove → install 重装生效。

### 配置（安装后第一步）

在被测工程根目录放 `whitebox.config.json`（可用配置面板填写生成）：

```json
{
  "test_root":    "whitebox-test",
  "source_root":  "path/to/source",
  "include_dirs": ["path/to/bsp"],
  "source_tag":   "my-project",
  "gcc":          "C:/msys64/ucrt64/bin/gcc.exe",
  "gcov":         "C:/msys64/ucrt64/bin/gcov.exe",
  "min_line":     85,
  "min_branch":   80,
  "mode":         "project",
  "modules":      ["App", "task"],
  "change": {
    "link":         "",
    "module":       "App",
    "points":       ["改前行为 → 改后行为"],
    "report_dir":   "test-docs",
    "case_prefix":  "CD"
  }
}
```

| 键 | 必填 | 说明 |
|---|---|---|
| `source_root` | ✓ | 被测源码根目录（面板「自动识别」可自动填） |
| `test_root` | | 测试根目录，默认 `whitebox-test` |
| `include_dirs` | | 附加头文件目录数组（自动识别可填） |
| `source_tag` | | gcov Source 过滤标记（自动识别取工作区相对首段） |
| `gcc` / `gcov` | | 工具路径，默认 PATH 查找（含 MSYS2 ucrt64 常见位置回退） |
| `min_line` / `min_branch` | | 覆盖率门禁 %，默认 85 / 80（面板步进器调整） |
| `mode` | | `project` 全项目测试 / `change` 更改点测试 |
| `modules` | | 全项目模式下选中的模块名数组 |
| `change` | | 更改点测试参数：`link` 飞书更改单链接、`module` 目标模块、`points` 变更点清单、`report_dir` 报告目录（默认 test-docs）、`case_prefix` 用例前缀（默认 CD） |

查找顺序：`--config` 显式指定 > 环境变量 `WHITEBOX_CONFIG` > 从当前目录逐级向上找。路径均相对配置文件所在目录解析。

---

## 5. 使用方式

### 5.1 面板三步走（推荐，傻瓜式）

1. **打开面板**：左栏最底部（Settings 旁）点「白盒测试配置」。
2. **选目录 → 自动识别**：点「选择目录」选项目总工程目录 → 点「自动识别」，源码根/头文件/覆盖率标记自动填好，下方列出检测到的模块，点选本次要测的模块。
3. **选模式 → 保存**：
   - **全项目测试**：模块多选 + 覆盖率门禁（−/＋ 点击调），适合首次建测试和版本回归；
   - **更改点测试**：贴飞书更改单链接或写变更点（一行一个"改前 → 改后"）+ 选目标模块，适合只改一处时的定向验证。

保存后配置写入 `<工作区>/whitebox.config.json`，然后对 AI 说「对选中的模块做白盒测试」或「按更改单做变更点测试」。

### 5.2 命令行（wb.py）

```sh
python <技能>/scripts/wb.py new App/NewModule.c [中文名]  # 生成 test_/stub_ 骨架并注册 suites.json
python <技能>/scripts/wb.py run [test_a test_b]           # 跑指定/全部套件，汇总 checks
python <技能>/scripts/wb.py gate [--min-line 85 --min-branch 80]
                                   # 全量回归 + 覆盖率门禁（CI 用：不达标非零退出；缺省取配置）
python <技能>/scripts/wb.py cases                          # 输出 TEST() 用例清单
python <技能>/scripts/wb.py vg App/Mod.c [...]             # 环复杂度表
```

### 5.3 对话式

在 DSH 中直接说「对 XX 模块做白盒测试」，技能按 P0~P7 流程产出：结构分析 → 用例表 → 测试脚本 → 覆盖率 → 执行记录 → 汇总报告 + 控制逻辑学习手册。

### 5.4 典型工作流（单模块）

1. `wb.py new App/Foo.c` → 得到 `tests/test_foo.c` + `stubs/stub_foo.c` 骨架；
2. 按 P3 优先级填用例（命名 `<ID>_<目标>`，ID 与用例表对应）；
3. `wb.py run test_foo` 调试至全绿；
4. `wb.py gate` 全量回归 + 覆盖率门禁；
5. 缺陷记入 fragment（等级/位置/复现/建议）并固化锁定用例；
6. 文档数字同步更新。

### 5.5 代码更新后（增量回归 5 步）

1. diff 定位受影响模块 → 2. `wb.py gate` 一键回归+门禁 → 3. 新增/变更分支补用例 → 4. 更新文档数字 → 5. 高危缺陷用锁定用例反向验证是否已修。

---

### 5.6 更改单驱动的变更点测试（定向测试）

当更改单只改模块某一处时，不重测整个模块，只对**变更点**及其影响面定向测试。输入三种形态可混用：

- **更改单对比截图**（表格里"原功能截图 vs 更改后截图、更改处标黄"的图片）直接发图；
- **飞书更改单链接**（文档/wiki/多维表格），读全文与嵌入图片，以原文为准；
- **文字描述**（变更点 + 新旧行为）。

流程：变更点提取（列"改前行为/改后行为/依据"清单；**多轮逐图核对**——区分更改前/更改后图、图内文字单独确认（图片 alt/文本提取拿不到图内规格，接口不可用时请用户发原图）、证据效力=图内原文（标黄）＞alt＞正文·冲突以图表为准、识别清单先给用户过目再写用例）→ 代码映射（走 00 手册条件路径表的"变更落点"列，缺则 grep 定位）→ 定向用例三类（**A 改后行为断言 / B 改前行为锁定 / C 邻近回归**，命名 `CDxx_<目标>`）→ `wb.py run` + `gate` 执行 → 产出**变更点测试报告**（模板 `templates/change-order-test.md`：变更点清单/映射表/用例表/执行结果/覆盖率增量/未覆盖说明）。

边界：证明的是"代码行为与更改单宣称一致"，不证明需求本身正确；找不到代码落点的变更点如实列"无落点"；飞书内容仅作测试输入，不写入公开文档。

---

## 6. 测试方法论（白盒）

### 6.1 三类打桩

1. **MCU 头/寄存器桩**：按芯片系列写桩头（templates/harness/ 有示例），只声明被用到的类型/函数，宿主机即可编译；
2. **硬件调用记录器**（hwlog.h）：硬件调用记入事件队列，断言"调了什么、调了几次、什么顺序"；返回值可编程，模拟 ADC 采样值、Flash 写失败等故障注入；
3. **跨模块全局桩**：stub 文件里 include 头后直接定义全局实例（如 `SysModeCtrl_t SysModeCtrl_out;`），控制被测模块的输入。

### 6.2 两个白盒技巧

- **#include 被测 .c**：测试文件直接 include 被测 .c 成同一编译单元，可访问/重置 static 变量（私有状态可测）；此时 `--modules` 留空，gcov 归属仍正确；
- **#undef/#define 重定向**：把底层读写宏（如 `DataFlashRead`）重定向到假外设（如 8KB 假闪存 + 可编程失败返回码），实现故障注入与边界模拟。

### 6.3 用例设计五级优先级

1. 入口函数冒烟（基本可达）→ 2. 每个分支条件的真假方向（语句+分支覆盖）→ 3. 独立路径 → 4. 边界/饱和/回绕（无符号回绕安全比较、0xFFFF 饱和、顶格索引）→ 5. **缺陷锁定用例**（发现缺陷先写"当前行为"锁定用例，修复后翻转断言）。

### 6.4 覆盖率闭环（口径是关键）

- **主测口径为准**：每模块以其专属测试工程的单份 `.gcov` 统计；跨构建并集会因 gcov 分支编号错位虚增分支总数，仅作交叉参考；
- 验收线默认行 ≥85%、分支 ≥80%；
- 残余未覆盖边**逐条归因**：死分支 / 防御性判空（可留）vs 漏测（必须补）vs 不可安全测试（如必然解引用崩溃的路径，列不可覆盖表写明原因）。

### 6.5 缺陷分级

| 等级 | 判据 |
|---|---|
| [高] | 功能失效 / 崩溃 / 数据丢失 |
| [中] | 异常工况行为错误 / 不可重入 / 与注释或平行模块不一致 |
| [低] | 命名 / 注释 / 硬编码 |

报告格式：等级 | 位置（文件:行号）| 现象 | 复现（用例 ID）| 建议。禁用代码内缺陷标"·禁用"单独列出，恢复启用前列修复清单。

### 6.6 测试证据链（7 件交付文档）

| # | 文档 | 定位 |
|---|---|---|
| 00 | 控制逻辑学习手册 | 学习入口：功能定位/运行流程/核心逻辑详解/条件路径表/状态变量/对照练习/易错点 |
| 01 | 结构分析 | 代码地图：运行流程全景、环复杂度、独立路径 |
| 02 | 测试用例表 | 实验清单：用例 × 覆盖目标映射 |
| 03 | 测试脚本说明 | 工具说明书：目录/构建/约定/环境坑 |
| 04 | 覆盖率报告 | 体检报告：主测口径 + 残余逐条归因 |
| 05 | 执行记录 | 实验记录本：环境、逐套结果、可复现命令 |
| 06 | 汇总报告 | 问题清单：缺陷汇总（分级）+ 处置优先级 |

---

## 7. 环境要求与已知坑

**环境**：Windows + MSYS2 ucrt64 GCC（宿主机编译）；脚本兼容 Linux/macOS（gcc/gcov 自 PATH 查找）。

Windows + MSYS2 环境的 6 个已知坑（脚本已内置处理，详见 SKILL.md）：

1. gcc 静默 exit 1 / cc1.exe 0xC0000139：PATH 被其他工具链 DLL 污染 → 构建前前置 ucrt64\bin；
2. subprocess 解码必须 `encoding="utf-8", errors="replace"`，否则中文诊断触发 UnicodeDecodeError 吞真错；
3. 控制台打印非 ASCII 前 `sys.stdout.reconfigure(encoding="utf-8")`；
4. gcov `-c` 分支行是 `branch N taken <次数>` 不是百分比；
5. `Path("M.c").stem` 会吃掉 `.c`，gcov 文件名用 `primary + ".gcov"`；
6. Python f-string 内嵌 C 大括号会 SyntaxError，模板用占位符 replace。

---

## 8. 版本、来源与许可

| 项 | 值 |
|---|---|
| 仓库 | https://github.com/kedeshuai/dsh-plugin |
| 插件市场 | 已收录至社区目录 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)（条目 `data/plugins/kedeshuai__dsh-plugin.yml`） |
| Release | https://github.com/kedeshuai/dsh-plugin/releases |
| 当前版本 | 0.2.0 |
| 许可 | MIT |
