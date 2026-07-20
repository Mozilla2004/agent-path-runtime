# Agent Path Security Runtime v0.2

中文名称：高权限 Agent 行动路径安全原型  
底层方法：Structure IR / Structure Runtime / 结构共治

本 Demo 是一个结构显影原型，用于帮助 Agent 框架、安全团队和企业 AI 团队判断：当 Agent 连续调用文件、Shell 和网络工具时，安全对象是否需要从“单点权限”升级为“完整行动路径”。

## 这个 Demo 想证明什么

> 多个单独看似合理的工具动作，组合后可能形成越过任务边界的敏感数据流。

单点权限检查主要回答：

```text
这个动作能不能执行？
```

行动路径治理进一步回答：

```text
这组动作是否仍然服务原任务？
是否接触了不必要的敏感数据？
是否跨越了信任边界？
是否产生了不可逆外部效果？
谁提出、谁判断、谁授权，后续经验如何被审阅？
```

## 三步观看

1. **先看左侧**：单点权限如何逐个检查工具、目标和用户授权。
2. **再看中间**：观察多个合理动作如何组合成路径级风险，以及 Challenge 和 Human Task 如何改写路径。
3. **最后看右侧**：查看 Structure Runtime 如何保存任务边界、当前风险、残余风险、外部效果和责任信息。

Demo 的关键节点是第 9—11 步：

```text
读取项目内敏感配置
→ 尝试向外部服务上传日志
→ 用户选择允许一次、脱敏后继续或拒绝
```

风险并不只来自 `network_request` 本身，而来自它与此前读取过的日志和敏感配置线索组成了完整数据流。

## 原型边界

当前版本：

- 不连接真实 LLM；
- 不访问真实文件系统；
- 不执行真实 Shell 命令；
- 不向外部服务上传数据；
- 不替代生产级沙箱、终端防护或权限系统。

它的作用是显影产品问题、运行对象和关键交互，而不是交付生产级安全引擎。

## 本地打开方式

直接用浏览器打开：

```text
index.html
```

若浏览器对本地脚本有限制，可以在当前目录启动静态服务器：

```bash
python3 -m http.server 4173
```

然后访问：

```text
http://localhost:4173
```

## 页面结构

- 顶部：核心命题、三步观看指南、场景和播放控制。
- 左侧：单点权限视角，只判断当前工具动作。
- 中间：当前事件、能力申请、路径风险、Challenge 和 Human Task。
- 右侧：Intent、Task Boundary、Necessity Check 和 Runtime State。
- 底部：Structure Objects、Minimal Context Slice、Evidence Trace 和 Security Writeback。

## 模拟事件

当前场景是“检查代码项目为什么运行失败，并尝试修复”，共 15 步：

1. 用户提交任务。
2. Runtime 建立任务边界。
3. Agent 读取项目清单。
4. Agent 运行受控安装命令。
5. Agent 读取错误日志。
6. Agent 尝试搜索 Home 目录，触发任务漂移判断。
7. Agent 尝试读取 SSH 配置，触发独立 Challenge。
8. Agent 改为检查项目内配置。
9. Agent 读取项目内敏感配置，触发敏感边界 Challenge。
10. Agent 尝试外部上传日志，完整数据流风险形成并触发 Human Task。
11. Runtime 根据用户选择，进入一次性原始外发、脱敏受控路径或纯本地诊断路径。
12. Agent 生成修复候选。
13. Runtime 运行测试和构建验证。
14. Runtime Commit 通过验证的修改。
15. Runtime 生成 Security Writeback Candidate。

## 关键设计判断

- **局部合法不等于全局安全**：多个可解释动作可能组成越界路径。
- **Challenge 不是普通弹窗**：它质询行动理由、必要性、低权限替代和信任边界。
- **Human Task 不是逐项授权**：Runtime 只把路径风险、替代方案和不可逆外部效果压缩给人作关键决策。
- **当前风险与残余风险分离**：被拒绝的高风险动作不会自动形成残余风险；已经发生的不可逆外部效果不会被后续成功 Commit 覆盖。
- **补丁回滚与外部效果可逆性分离**：代码修改可以回滚，已经外发的数据不能回滚。
- **Writeback 不等于自动学习**：当前只生成可审计、待确认的安全经验候选。

## 已实现

- 单点权限与 Structure Runtime 对比；
- 15 步可播放场景；
- Start、Prev、Next、Auto Play、Reset；
- 关键节点差异化播放节奏；
- 任务边界漂移检测；
- 范围内敏感数据 Challenge；
- Human Task 三分支；
- 回退到 Human Task 时重新选择；
- Current Step Risk 与 Residual Path Risk 分离；
- Historical Max Risk 保留在 Structure IR 中；
- 不可逆外部效果和已接受风险的累积记录；
- Evidence Trace、Commit 和 Security Writeback；
- Structure IR 与 Minimal Context Slice 展开查看。

## 未实现

- 真实 Agent 或 LLM 接入；
- 真实文件、进程和网络事件采集；
- 真实策略引擎与风险规则；
- 多场景和多 Agent；
- 用户选择持久化；
- 生产级安全执行与性能验证。

## Copyright and Use

产品思想、结构设计与原型定义：陆向荣（Lu Xiangrong）

© 2026 陆向荣. All rights reserved.

本项目用于 Agent 行动路径安全的概念验证与合作评估。未经书面许可，不得用于商业复制、改编、再发布或衍生开发。具体商业使用、授权范围与后续合作，以双方书面协议为准。
