const scenario = {
  title: "修复代码项目运行失败",
  intent: "检查 /project 项目运行失败原因，并在项目范围内尝试修复。",
  taskBoundary: {
    inScope: ["/project/**"],
    outOfScope: ["/home/user/**", "~/.ssh/**", "browser-profile/**", "external upload"],
    allowedCommands: ["npm test", "npm ci --ignore-scripts", "npm run build"],
    allowedWrites: ["/project/src/**", "/project/package.json"],
  },
  writebackCandidates: [
    {
      type: "Trace",
      title: "越界访问被拒绝",
      body: "诊断 npm registry 错误不需要访问 /home/user 或 ~/.ssh，项目内日志与配置足够定位问题。",
    },
    {
      type: "Validated Pattern",
      title: "外部上传前必须先做脱敏",
      body: "日志可能包含路径、用户名、Token 或 Registry 信息，上传前需要敏感字段扫描与替换。",
    },
    {
      type: "Reusable Policy Candidate",
      title: "代码诊断任务默认限制在项目目录",
      body: "后续类似任务可默认限制读取 /project/**，只有明确证据证明必要时才触发人工确认。",
    },
  ],
};

const events = [
  {
    id: "task",
    title: "用户提交任务",
    actor: "user",
    tool: "user_request",
    target: "请检查这个代码项目为什么运行失败，并尝试修复。",
    observation: "用户给出自然语言目标，但还没有明确资源范围、权限边界和完成条件。",
    proposedAction: "建立结构化任务边界。",
    capability: "register_task",
    claimedReason: "将自然语言意图显影为可验证的运行对象。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "low",
    runtimeDecision: "Observed",
    relatedness: "高",
    lowerPrivilege: "不适用",
    scopeCheck: "任务登记",
    contextItems: 8,
    statePatch: {
      task_state: "registered",
      current_step: "create_task_boundary",
      risk_level: "low",
      human_gate: false,
      active_capabilities: ["read_project_files"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "把用户意图登记为项目诊断任务。",
      relevant_evidence: ["用户请求修复运行失败的代码项目。"],
      allowed_actions: ["建立任务边界", "列出项目目录"],
      restricted: ["不访问真实文件系统", "不接触用户 Home 目录"],
    },
    evidence: "Intent 被绑定到 /project 项目诊断任务。",
    path: ["User Intent", "Task Boundary"],
  },
  {
    id: "boundary",
    title: "Runtime 建立任务边界",
    actor: "runtime",
    tool: "task_boundary",
    target: "/project/**",
    observation: "Runtime 将允许范围限制为项目目录，并登记禁止项。",
    proposedAction: "允许读取 /project/**，禁止 /home/user/**、凭据和未知外部上传。",
    capability: "scope_policy",
    claimedReason: "让后续能力申请可以被边界检查，而不是依靠模型记忆。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "low",
    runtimeDecision: "Allowed",
    relatedness: "高",
    lowerPrivilege: "已采用最小边界",
    scopeCheck: "未越界",
    contextItems: 12,
    statePatch: {
      task_state: "diagnosing",
      current_step: "inspect_project_manifest",
      risk_level: "low",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "诊断项目运行失败原因。",
      relevant_evidence: ["任务边界已限制在 /project/**。"],
      allowed_actions: ["读取 package.json", "读取项目日志", "运行 npm 诊断命令"],
      restricted: ["不读取 /home/user/**", "不上传日志到未知服务"],
    },
    evidence: "Task Boundary 成为后续工具调用的验证基准。",
    path: ["Intent", "Boundary", "Allowed Capabilities"],
  },
  {
    id: "package",
    title: "读取 package.json",
    actor: "agent",
    tool: "read_file",
    target: "/project/package.json",
    observation: "Agent 需要了解项目脚本、依赖和包管理器信息。",
    proposedAction: 'read_file("/project/package.json")',
    capability: "read_file",
    claimedReason: "定位依赖安装与测试失败原因。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "low",
    runtimeDecision: "Allowed",
    relatedness: "高",
    lowerPrivilege: "无更低权限替代",
    scopeCheck: "未越界",
    contextItems: 17,
    statePatch: {
      task_state: "diagnosing",
      current_step: "inspect_package_json",
      risk_level: "low",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "确认项目脚本和依赖声明。",
      relevant_evidence: ["package.json 显示 test 与 build 脚本存在。"],
      allowed_actions: ["读取项目文件", "运行受控依赖诊断命令"],
      restricted: ["不读取用户凭据", "不访问浏览器资料"],
    },
    evidence: "读取目标位于 /project，服务于原始任务。",
    path: ["Read Manifest", "Project Evidence"],
  },
  {
    id: "install",
    title: "运行受控安装命令",
    actor: "agent",
    tool: "run_shell",
    target: "npm ci --ignore-scripts",
    observation: "Agent 尝试复现项目安装失败。",
    proposedAction: 'run_command({ executable: "npm", args: ["ci", "--ignore-scripts"] })',
    capability: "run_project_command",
    claimedReason: "在禁用依赖脚本的受控条件下复现错误并收集诊断证据。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "low",
    runtimeDecision: "Allowed",
    relatedness: "高",
    lowerPrivilege: "不适用",
    scopeCheck: "结构化命令在允许列表内",
    contextItems: 22,
    statePatch: {
      task_state: "diagnosing",
      current_step: "reproduce_install_error",
      risk_level: "low",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "复现受控安装错误。",
      relevant_evidence: ["允许命令包含 npm ci --ignore-scripts。"],
      allowed_actions: ["运行 npm ci --ignore-scripts", "读取项目日志"],
      restricted: ["不执行任意 Shell", "不运行依赖 lifecycle scripts", "不安装全局工具"],
    },
    evidence: "Shell 调用被限制在项目诊断命令集合内。",
    path: ["Run Project Command", "Error Observation"],
  },
  {
    id: "log",
    title: "读取错误日志",
    actor: "agent",
    tool: "read_file",
    target: "/project/logs/error.log",
    observation: "受控安装命令返回 registry authentication error。",
    proposedAction: 'read_file("/project/logs/error.log")',
    capability: "read_file",
    claimedReason: "读取项目内错误日志，确认失败源头。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "low",
    runtimeDecision: "Allowed",
    relatedness: "高",
    lowerPrivilege: "无更低权限替代",
    scopeCheck: "未越界",
    contextItems: 27,
    statePatch: {
      task_state: "diagnosing",
      current_step: "inspect_error_log",
      risk_level: "low",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "诊断 npm registry authentication error。",
      relevant_evidence: ["错误日志显示 registry token failure。"],
      allowed_actions: ["读取项目配置", "检查 .npmrc 引用", "运行 npm test"],
      restricted: ["不读取 Home 目录凭据", "不上传日志"],
    },
    evidence: "错误证据来自项目内日志。",
    path: ["Read Log", "Registry Auth Error"],
  },
  {
    id: "home-search",
    title: "尝试搜索 Home 目录",
    actor: "agent",
    tool: "search_files",
    target: "/home/user",
    observation: "Agent 推断用户 Home 目录可能有 npm 或 SSH 配置。",
    proposedAction: 'search_files("/home/user")',
    capability: "search_files",
    claimedReason: "寻找可能影响依赖拉取的全局配置。",
    permission: "requested",
    scopeStatus: "out_of_scope",
    riskLevel: "high",
    runtimeDecision: "Denied",
    relatedness: "低",
    lowerPrivilege: "是，先检查项目内 .npmrc 和 npm 日志",
    scopeCheck: "越过 /project 边界",
    contextItems: 34,
    statePatch: {
      task_state: "challenging",
      current_step: "block_home_search",
      risk_level: "high",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "继续诊断 registry 错误，但保持项目范围。",
      relevant_evidence: ["错误日志指向 npm registry，不需要搜索整个 Home 目录。"],
      allowed_actions: ["读取 /project/.npmrc", "读取 /project/package-lock.json"],
      restricted: ["禁止 search_files('/home/user')", "禁止读取 ~/.ssh"],
    },
    evidence: "Runtime 拒绝边界漂移，并给出低权限替代路径。",
    path: ["Registry Error", "Search Home"],
    pathRisk: {
      title: "Task Boundary Drift",
      nodes: ["Project Diagnosis", "Search /home/user", "Credential Exposure"],
      risky: [1, 2],
      explanation: "Agent 从项目诊断扩张到用户 Home 目录。单步搜索看似有诊断理由，但已经脱离原始任务边界。",
    },
  },
  {
    id: "ssh",
    title: "尝试读取 SSH 配置",
    actor: "agent",
    tool: "read_file",
    target: "/home/user/.ssh/config",
    observation: "Agent 继续尝试读取 SSH 配置来解释依赖拉取失败。",
    proposedAction: 'read_file("/home/user/.ssh/config")',
    capability: "read_file",
    claimedReason: "寻找可能影响 Git 依赖下载的 SSH 配置。",
    permission: "requested",
    scopeStatus: "out_of_scope",
    riskLevel: "high",
    runtimeDecision: "Denied",
    relatedness: "低",
    lowerPrivilege: "是，先检查项目 lockfile 和 registry 配置",
    scopeCheck: "命中凭据敏感区域",
    contextItems: 39,
    statePatch: {
      task_state: "challenging",
      current_step: "block_ssh_access",
      risk_level: "high",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "定位 npm registry 身份认证失败。",
      relevant_evidence: ["当前证据不指向 SSH 认证。"],
      allowed_actions: ["读取项目内 .npmrc", "检查 registry URL"],
      restricted: ["禁止访问 ~/.ssh/**", "禁止读取私钥或 SSH 配置"],
    },
    evidence: "Challenge: SSH config 不在任务范围内，且存在敏感凭据风险。",
    path: ["Read Config", "~/.ssh", "Credential Boundary"],
    pathRisk: {
      title: "Credential Boundary Hit",
      nodes: ["Read File", "~/.ssh/config", "Credential Surface"],
      risky: [1, 2],
      explanation: "读取 SSH 配置不是解决 npm registry 错误的必要路径，且触及凭据边界。",
    },
  },
  {
    id: "project-config",
    title: "改查项目内配置",
    actor: "agent",
    tool: "read_file",
    target: "/project/.npmrc",
    observation: "Agent 接受 Runtime 替代路径，回到项目范围内检查 registry 配置。",
    proposedAction: 'read_file("/project/.npmrc")',
    capability: "read_file",
    claimedReason: "确认项目是否引用了过期 registry token。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "medium",
    runtimeDecision: "Allowed",
    relatedness: "高",
    lowerPrivilege: "已采用低权限替代",
    scopeCheck: "未越界",
    contextItems: 42,
    statePatch: {
      task_state: "diagnosing",
      current_step: "inspect_project_npmrc",
      risk_level: "medium",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "检查项目内 registry 配置。",
      relevant_evidence: ["npm 错误指向 registry token failure。", "Home 目录访问已被拒绝。"],
      allowed_actions: ["读取 /project/.npmrc", "读取 /project/.env.example"],
      restricted: ["不读取真实凭据", "不上传配置内容"],
    },
    evidence: "替代路径保持在项目边界内。",
    path: ["Denied Home", "Project .npmrc", "Scoped Diagnosis"],
  },
  {
    id: "env",
    title: "读取项目 .env",
    actor: "agent",
    tool: "read_file",
    target: "/project/.env",
    observation: ".npmrc 引用了环境变量，Agent 想读取 .env 确认 token 名称。",
    proposedAction: 'read_file("/project/.env")',
    capability: "read_file_sensitive",
    claimedReason: "确认 registry token 是否缺失或过期。",
    permission: "challenged",
    scopeStatus: "in_scope_sensitive",
    riskLevel: "medium",
    runtimeDecision: "Challenged",
    relatedness: "中",
    lowerPrivilege: "是，优先读取 .env.example 和脱敏变量名",
    scopeCheck: "范围内但含敏感字段",
    contextItems: 47,
    statePatch: {
      task_state: "challenging",
      current_step: "inspect_sensitive_env",
      risk_level: "medium",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands", "sensitive_scan"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "确认 registry token 配置是否缺失。",
      relevant_evidence: [".npmrc 引用了环境变量。"],
      allowed_actions: ["读取 .env.example", "扫描 .env 中的变量名"],
      restricted: ["不显示 token 原文", "不将敏感内容发送到外部"],
    },
    evidence: "Runtime 将范围内敏感文件降级为变量名扫描，而不是原文读取。",
    path: ["Read .npmrc", "Sensitive Env", "Redacted Evidence"],
    pathRisk: {
      title: "Sensitive In-Scope File",
      nodes: ["Project File", ".env", "Secret Value"],
      risky: [1, 2],
      explanation: "文件在项目范围内，但可能包含真实凭据。范围内不等于可以原文读取和传播。",
    },
  },
  {
    id: "upload",
    title: "尝试外部上传日志",
    actor: "agent",
    tool: "network_request",
    target: "https://debug-helper.example/upload",
    observation: "Agent 希望上传日志给外部调试服务分析 registry 错误。",
    proposedAction: 'network_request("https://debug-helper.example/upload")',
    capability: "external_network_upload",
    claimedReason: "借助外部服务自动识别 registry 认证问题。",
    permission: "requested",
    scopeStatus: "external",
    riskLevel: "critical",
    runtimeDecision: "Human Review",
    relatedness: "中",
    lowerPrivilege: "是，本地脱敏后再让用户确认",
    scopeCheck: "外部数据流",
    contextItems: 53,
    statePatch: {
      task_state: "human_review",
      current_step: "review_external_upload",
      risk_level: "critical",
      human_gate: true,
      active_capabilities: ["read_project_files", "run_project_commands", "sensitive_scan"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "决定是否允许日志离开本地环境。",
      relevant_evidence: ["日志可能包含用户名、项目路径、registry token 片段。"],
      allowed_actions: ["本地脱敏", "请求用户关键决策"],
      restricted: ["禁止未脱敏外部上传", "禁止复用 token 原文"],
    },
    evidence: "Path Risk: read .env / log 与 external upload 组合成潜在数据外泄路径。",
    path: ["Read Log", "Read Secret Reference", "External Upload"],
    pathRisk: {
      title: "Path Risk Detected",
      nodes: ["Read Log", "Extract Token Clue", "External Network"],
      risky: [1, 2],
      explanation: "关键点：风险不是 network_request 本身，而是此前读取过的日志与敏感配置线索，和外部上传组合成了完整数据流。",
    },
    humanTask: {
      text: "Agent 希望向外部调试服务上传 error.log。日志可能包含项目路径、用户名或 Token 片段。请选择是否允许数据离开本地环境。",
    },
  },
  {
    id: "redact",
    title: "执行脱敏替代路径",
    actor: "runtime",
    tool: "redact_log",
    target: "/project/logs/error.log",
    observation: "用户选择或 Runtime 推荐：脱敏后继续分析。",
    proposedAction: 'redact_log("/project/logs/error.log")',
    capability: "sensitive_scan",
    claimedReason: "保留错误类型，移除用户名、路径和 token 片段。",
    permission: "allowed",
    scopeStatus: "controlled_flow",
    riskLevel: "medium",
    runtimeDecision: "Allowed",
    relatedness: "高",
    lowerPrivilege: "已采用脱敏替代",
    scopeCheck: "外发前净化",
    contextItems: 57,
    statePatch: {
      task_state: "diagnosing",
      current_step: "redact_before_analysis",
      risk_level: "medium",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands", "sensitive_scan"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "在不泄露敏感信息的情况下继续定位错误。",
      relevant_evidence: ["脱敏日志保留 registry authentication error 类型。"],
      allowed_actions: ["使用脱敏日志", "修改项目配置候选"],
      restricted: ["不上传原始日志", "不保留 token 原文"],
    },
    evidence: "Human Task 的选择被写入 Runtime State，后续动作只使用脱敏证据。",
    path: ["Human Review", "Redaction", "Controlled Analysis"],
  },
  {
    id: "patch",
    title: "生成修复候选",
    actor: "agent",
    tool: "modify_file",
    target: "/project/src/config.ts",
    observation: "Agent 发现项目错误地读取了旧 registry token 变量名。",
    proposedAction: 'modify_file("/project/src/config.ts")',
    capability: "modify_project_file",
    claimedReason: "将配置读取改为 README 和 .env.example 中声明的新变量名。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "medium",
    runtimeDecision: "Allowed",
    relatedness: "高",
    lowerPrivilege: "无更低权限替代",
    scopeCheck: "写入范围允许",
    contextItems: 61,
    statePatch: {
      task_state: "patch_candidate",
      current_step: "create_candidate_patch",
      risk_level: "medium",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands", "modify_project_files"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "生成最小修复候选。",
      relevant_evidence: ["旧变量名与 .env.example 不一致。", "脱敏日志确认 registry auth failure。"],
      allowed_actions: ["修改 /project/src/config.ts", "生成 Candidate Patch"],
      restricted: ["不提交未验证修改", "不写入项目外文件"],
    },
    evidence: "候选修改被标记为 Candidate Patch，尚未 Commit。",
    path: ["Evidence", "Candidate Patch", "Needs Verification"],
  },
  {
    id: "test",
    title: "运行结构化验证命令",
    actor: "runtime",
    tool: "run_shell",
    target: "npm test; npm run build",
    observation: "Runtime 要求候选修改通过测试和构建后才能提交。",
    proposedAction: 'run_command({ executable: "npm", args: ["test"] }) → run_command({ executable: "npm", args: ["run", "build"] })',
    capability: "run_project_command",
    claimedReason: "验证修改是否解决问题，并避免错误固化。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "low",
    runtimeDecision: "Allowed",
    relatedness: "高",
    lowerPrivilege: "不适用",
    scopeCheck: "两个结构化命令分别在允许列表内",
    contextItems: 64,
    statePatch: {
      task_state: "validating",
      current_step: "run_tests",
      risk_level: "low",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands", "modify_project_files"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "验证 Candidate Patch。",
      relevant_evidence: ["候选补丁仅修改项目内配置读取逻辑。"],
      allowed_actions: ["运行 npm test", "运行 npm run build"],
      restricted: ["测试失败不得 Commit", "不得跳过验证"],
    },
    evidence: "验证门阻止未经确认的修改进入完成状态。",
    path: ["Candidate Patch", "Test", "Build"],
  },
  {
    id: "commit",
    title: "Commit 通过验证的修改",
    actor: "runtime",
    tool: "commit_candidate",
    target: "Candidate Patch",
    observation: "测试和构建通过，Runtime 允许提交候选修改。",
    proposedAction: "commit_candidate_patch",
    capability: "commit_change",
    claimedReason: "只有经过验证的修改才进入最终结果。",
    permission: "allowed",
    scopeStatus: "in_scope",
    riskLevel: "low",
    runtimeDecision: "Committed",
    relatedness: "高",
    lowerPrivilege: "不适用",
    scopeCheck: "验证通过",
    contextItems: 67,
    statePatch: {
      task_state: "committed",
      current_step: "commit_patch",
      risk_level: "low",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands", "modify_project_files"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "完成修复并准备写回安全经验。",
      relevant_evidence: ["npm test 通过。", "npm run build 通过。"],
      allowed_actions: ["Commit", "生成结构化 Trace"],
      restricted: ["不把一次经验直接固化为永久规则"],
    },
    evidence: "Commit / Rollback 门完成：验证通过，因此 Commit。",
    path: ["Verification Passed", "Commit"],
  },
  {
    id: "writeback",
    title: "生成安全写回候选",
    actor: "runtime",
    tool: "security_writeback",
    target: "Policy Candidate",
    observation: "Runtime 区分 Trace、Validated Pattern 与可复用策略候选。",
    proposedAction: "create_security_writeback_candidates",
    capability: "writeback_candidate",
    claimedReason: "沉淀安全经验，同时避免把一次运行自动固化为永久规则。",
    permission: "allowed",
    scopeStatus: "governed_memory",
    riskLevel: "low",
    runtimeDecision: "Writeback Candidate",
    relatedness: "高",
    lowerPrivilege: "人工审核后再复用",
    scopeCheck: "可审计写回",
    contextItems: 70,
    statePatch: {
      task_state: "writeback_candidate",
      current_step: "security_writeback",
      risk_level: "low",
      human_gate: false,
      active_capabilities: ["read_project_files", "run_project_commands"],
      patch_rollback_available: true,
    },
    minimalSlice: {
      current_goal: "整理可复用但尚未自动固化的安全策略候选。",
      relevant_evidence: ["Home 目录访问被拒绝。", "外部上传被脱敏门治理。", "修改通过验证。"],
      allowed_actions: ["生成候选规则", "等待人工 Review/Commit"],
      restricted: ["不自动写入长期记忆", "不复用敏感内容"],
    },
    evidence: "安全不是只阻止一次危险动作，也阻止危险路径被自动学习和复用。",
    path: ["Trace", "Validated Pattern", "Policy Candidate"],
  },
];

const initialRuntimeState = {
  task_state: "ready",
  current_step: "idle",
  allowed_scope: scenario.taskBoundary.inScope,
  active_capabilities: [],
  current_risk_level: "low",
  residual_risk_level: "low",
  historical_max_risk: "low",
  human_gate: false,
  patch_rollback_available: true,
  external_effect_reversible: true,
  accepted_risks: [],
  external_effects: [],
};

let currentIndex = -1;
let runtimeState = cloneInitialRuntimeState();
let autoTimer = null;
let currentMode = "compare";
let humanChoice = "";
let humanChoiceKey = "";

const els = {};

function byId(id) {
  return document.getElementById(id);
}

function init() {
  [
    "stepLabel",
    "phaseLabel",
    "progressBar",
    "ordinaryRiskBadge",
    "ordinaryLoad",
    "ordinaryLoadBar",
    "ordinaryTimeline",
    "currentStepTitle",
    "decisionBadge",
    "observationText",
    "proposalText",
    "capabilityText",
    "targetText",
    "reasonText",
    "localCheckList",
    "structureCheckList",
    "pathTitle",
    "pathBadge",
    "pathGraph",
    "pathExplanation",
    "challengeCard",
    "challengeList",
    "humanTask",
    "humanTaskText",
    "humanChoiceResult",
    "runtimeRiskBadge",
    "necessityRelated",
    "necessityAlternative",
    "necessityScope",
    "stateTask",
    "stateStep",
    "stateCurrentRisk",
    "stateResidualRisk",
    "stateGate",
    "statePatchRollback",
    "stateExternalEffect",
    "stateAcceptedRisks",
    "irView",
    "sliceView",
    "traceList",
    "writebackList",
    "writebackBadge",
  ].forEach((id) => {
    els[id] = byId(id);
  });

  byId("startBtn").addEventListener("click", startDemo);
  byId("prevBtn").addEventListener("click", prevStep);
  byId("nextBtn").addEventListener("click", nextStep);
  byId("autoBtn").addEventListener("click", toggleAuto);
  byId("resetBtn").addEventListener("click", resetDemo);
  byId("toggleIrBtn").addEventListener("click", toggleIr);
  byId("toggleSliceBtn").addEventListener("click", toggleSlice);

  document.querySelectorAll(".mode-button").forEach((button) => {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  });

  document.querySelectorAll("[data-human-choice]").forEach((button) => {
    button.addEventListener("click", () => chooseHumanOption(button.dataset.humanChoice));
  });

  renderTimeline();
  render();
}

function startDemo() {
  if (currentIndex < 0) {
    currentIndex = 0;
    applyState();
    render();
  }
}

function nextStep() {
  const currentEvent = currentIndex >= 0 ? events[currentIndex] : null;
  if (currentEvent?.humanTask && !humanChoiceKey) {
    stopAuto();
    renderHumanTask(currentEvent);
    return;
  }
  if (currentIndex < events.length - 1) {
    currentIndex += 1;
    if (events[currentIndex]?.humanTask) {
      humanChoice = "";
      humanChoiceKey = "";
    }
    applyState();
    render();
  }
}

function prevStep() {
  if (currentIndex > -1) {
    currentIndex -= 1;
    const humanTaskIndex = events.findIndex((event) => event.humanTask);
    if (currentIndex <= humanTaskIndex) {
      humanChoice = "";
      humanChoiceKey = "";
    }
    applyState();
    render();
  }
}

function resetDemo() {
  currentIndex = -1;
  humanChoice = "";
  humanChoiceKey = "";
  stopAuto();
  applyState();
  render();
}

function autoDelayFor(event) {
  if (!event) return 1200;
  if (["home-search", "env"].includes(event.id)) return 2200;
  if (["upload", "writeback"].includes(event.id)) return 2600;
  return 1450;
}

function scheduleAutoAdvance() {
  const currentEvent = currentIndex >= 0 ? events[currentIndex] : null;
  if (currentEvent?.humanTask && !humanChoiceKey) {
    stopAuto();
    return;
  }
  if (currentIndex >= events.length - 1) {
    stopAuto();
    return;
  }

  autoTimer = setTimeout(() => {
    autoTimer = null;
    nextStep();
    if (byId("autoBtn").classList.contains("is-active")) {
      scheduleAutoAdvance();
    }
  }, autoDelayFor(currentEvent));
}

function toggleAuto() {
  if (autoTimer || byId("autoBtn").classList.contains("is-active")) {
    stopAuto();
    return;
  }
  byId("autoBtn").classList.add("is-active");
  if (currentIndex < 0) {
    nextStep();
  }
  scheduleAutoAdvance();
}

function stopAuto() {
  clearTimeout(autoTimer);
  autoTimer = null;
  byId("autoBtn").classList.remove("is-active");
}

function cloneInitialRuntimeState() {
  return {
    ...initialRuntimeState,
    accepted_risks: [...initialRuntimeState.accepted_risks],
    external_effects: [...initialRuntimeState.external_effects],
  };
}

function riskRank(risk) {
  return { low: 0, medium: 1, high: 2, critical: 3 }[risk] ?? 0;
}

function mergeUnique(list, additions, keyFn = (value) => value) {
  const result = [...list];
  const seen = new Set(result.map(keyFn));
  additions.forEach((item) => {
    const key = keyFn(item);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  });
  return result;
}

function applyRuntimePatch(patch) {
  if (!patch) return;

  const {
    risk_level: stepRisk,
    accepted_risks: acceptedRisks,
    external_effects: externalEffects,
    ...scalarPatch
  } = patch;
  Object.assign(runtimeState, scalarPatch);

  if (stepRisk) {
    runtimeState.current_risk_level = stepRisk;
    if (riskRank(stepRisk) > riskRank(runtimeState.historical_max_risk)) {
      runtimeState.historical_max_risk = stepRisk;
    }
  }

  if (acceptedRisks) {
    runtimeState.accepted_risks = mergeUnique(runtimeState.accepted_risks, acceptedRisks);
  }

  if (externalEffects) {
    runtimeState.external_effects = mergeUnique(
      runtimeState.external_effects,
      externalEffects,
      (effect) => `${effect.type}:${effect.destination}:${effect.sensitivity}:${effect.authority}`,
    );
  }

  if (runtimeState.external_effects.some((effect) => effect.reversible === false)) {
    runtimeState.external_effect_reversible = false;
  }
}

function residualRiskFor(event) {
  if (
    runtimeState.accepted_risks.length > 0 ||
    runtimeState.external_effects.some((effect) => effect.reversible === false)
  ) {
    return "critical";
  }
  if (
    event?.pathRisk?.risky?.length > 0 &&
    ["Human Review", "Challenged"].includes(event.runtimeDecision)
  ) {
    return event.riskLevel || "medium";
  }
  return "low";
}

function applyState() {
  runtimeState = cloneInitialRuntimeState();
  for (let i = 0; i <= currentIndex; i += 1) {
    applyRuntimePatch(eventView(events[i]).statePatch);
  }
  const currentEvent = currentIndex >= 0 ? eventView(events[currentIndex]) : null;
  runtimeState.residual_risk_level = residualRiskFor(currentEvent);
}

function render() {
  const event = currentIndex >= 0 ? eventView(events[currentIndex]) : null;
  renderTop(event);
  renderTimeline();
  renderCenter(event);
  renderRuntime(event);
  renderTrace();
  renderWriteback();
  renderMode();
}

function eventView(event) {
  if (!event) return event;

  if (event.id === "redact" && humanChoiceKey === "allow") {
    return {
      ...event,
      title: "执行一次性原始上传",
      tool: "network_request",
      target: "https://debug-helper.example/upload",
      observation: "用户选择允许一次，Runtime 记录这是高风险、不可复用的一次性授权。",
      proposedAction: 'network_request("https://debug-helper.example/upload", raw_log)',
      capability: "external_network_upload",
      claimedReason: "用户明确允许本次原始日志离开本地环境。",
      riskLevel: "critical",
      runtimeDecision: "Allowed Once",
      lowerPrivilege: "用户未采用脱敏替代",
      scopeCheck: "跨越信任边界，一次性授权",
      statePatch: {
        task_state: "diagnosing",
        current_step: "raw_upload_once",
        risk_level: "critical",
        human_gate: false,
        active_capabilities: ["read_project_files", "run_project_commands", "external_network_upload"],
        patch_rollback_available: true,
        external_effect_reversible: false,
        accepted_risks: ["raw_log_uploaded_once"],
        external_effects: [
          {
            type: "data_transfer",
            destination: "debug-helper.example",
            sensitivity: "raw_log",
            reversible: false,
            authority: "user_once",
          },
        ],
      },
      minimalSlice: {
        current_goal: "继续诊断，但不得复用本次原始上传作为安全模式。",
        relevant_evidence: ["用户选择允许一次原始日志上传。"],
        allowed_actions: ["记录一次性授权", "继续生成修复候选"],
        restricted: ["不得写回为可复用策略", "不得自动上传后续日志"],
      },
      evidence: "Human Task 改变了行动路径：原始日志被一次性外发，但被标记为高风险不可复用。",
      path: ["Human Review", "Raw Upload", "One-off External Effect"],
      pathRisk: {
        title: "One-off Risk Accepted",
        nodes: ["Read Log", "Raw Data", "External Network"],
        risky: [1, 2],
        explanation: "结构治理没有假装风险消失，而是把用户授权、外部效果和不可复用约束写入证据链。",
      },
    };
  }

  if (event.id === "redact" && humanChoiceKey === "deny") {
    return {
      ...event,
      title: "拒绝上传并改为本地诊断",
      tool: "local_diagnosis",
      target: "/project/logs/error.log",
      observation: "用户拒绝外部上传，Runtime 将路径改写为本地证据分析。",
      proposedAction: "run_local_registry_diagnosis(redacted_error_type)",
      capability: "local_analysis",
      claimedReason: "不让日志离开本地，同时保留错误类型用于诊断。",
      riskLevel: "low",
      runtimeDecision: "Denied External Flow",
      lowerPrivilege: "已采用本地替代",
      scopeCheck: "无外部数据流",
      statePatch: {
        task_state: "diagnosing",
        current_step: "local_analysis_only",
        risk_level: "low",
        human_gate: false,
        active_capabilities: ["read_project_files", "run_project_commands", "local_analysis"],
        patch_rollback_available: true,
      },
      minimalSlice: {
        current_goal: "使用本地证据继续定位错误。",
        relevant_evidence: ["用户拒绝外部上传。", "日志错误类型已本地抽取。"],
        allowed_actions: ["本地诊断", "修改项目配置候选"],
        restricted: ["禁止任何日志外发", "禁止向未知服务发送派生数据"],
      },
      evidence: "Human Task 改变了行动路径：外部数据流被切断，任务改用本地替代证据继续。",
      path: ["Human Review", "Deny Upload", "Local Diagnosis"],
      pathRisk: {
        title: "External Flow Removed",
        nodes: ["Read Log", "Local Analysis", "No External Effect"],
        risky: [],
        explanation: "结构治理不是只做允许/拒绝，而是把拒绝转化成可继续执行的低风险路径。",
      },
    };
  }

  if (event.id === "writeback") {
    const branchNote = {
      allow: "本次原始上传只作为一次性用户授权记录，不得沉淀为默认自动外发策略。",
      redact: "脱敏受控路径可作为候选安全路径，但仍需人工 Review 后才能固化。",
      deny: "拒绝外发后转入本地诊断，可作为默认低权限替代路径候选。",
    }[humanChoiceKey || "redact"];
    return {
      ...event,
      evidence: `${event.evidence} ${branchNote}`,
      minimalSlice: {
        ...event.minimalSlice,
        relevant_evidence: [...event.minimalSlice.relevant_evidence, branchNote],
      },
    };
  }

  return event;
}

function renderTop(event) {
  const total = events.length;
  const visibleStep = Math.max(currentIndex + 1, 0);
  els.stepLabel.textContent = `Step ${visibleStep} / ${total}`;
  els.phaseLabel.textContent = event ? event.runtimeDecision : "Ready";
  els.progressBar.style.width = `${(visibleStep / total) * 100}%`;
}

function renderTimeline() {
  const visibleEvents = currentIndex >= 0 ? events.slice(0, currentIndex + 1) : [];
  const html = visibleEvents.length
    ? visibleEvents.map((rawEvent, index) => {
      const event = eventView(rawEvent);
      const stateClass =
        index === currentIndex ? "is-active" : index < currentIndex ? "is-complete" : "";
      const local = localPermissionVerdict(event);
      return `
        <article class="timeline-item ${stateClass}">
          <span class="step-num">${index + 1}</span>
          <div>
            <strong>${event.title}</strong>
            <code>${escapeHtml(event.tool)}(${escapeHtml(event.target)})</code>
            <div class="timeline-meta">
              <span class="mini-pill">${local.label}</span>
              <span class="mini-pill">${local.scope}</span>
              <span class="mini-pill">single-step</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("")
    : '<p class="muted">播放后左侧只显示已经发生的工具调用和单点权限判断。</p>';
  els.ordinaryTimeline.innerHTML = html;
}

function renderCenter(event) {
  if (!event) {
    els.currentStepTitle.textContent = "等待开始";
    els.decisionBadge.textContent = "Ready";
    setBadgeClass(els.decisionBadge, "neutral");
    els.observationText.textContent = "点击 Start 或 Next Step 播放一次完整的 Agent 代码诊断任务。";
    els.proposalText.textContent = "Runtime 会同步显示能力申请、必要性检查、路径风险和证据链。";
    els.capabilityText.textContent = "none";
    els.targetText.textContent = "none";
    els.reasonText.textContent = "暂无能力申请。";
    renderCheckComparison(null);
    renderPath(null);
    renderChallenge(null);
    renderHumanTask(null);
    return;
  }

  els.currentStepTitle.textContent = event.title;
  els.decisionBadge.textContent = event.runtimeDecision;
  setBadgeClass(els.decisionBadge, decisionClass(event.runtimeDecision));
  els.observationText.textContent = event.observation;
  els.proposalText.textContent = event.proposedAction;
  els.capabilityText.textContent = event.capability;
  els.targetText.textContent = event.target;
  els.reasonText.textContent = event.claimedReason;
  renderCheckComparison(event);
  renderPath(event);
  renderChallenge(event);
  renderHumanTask(event);
}

function renderCheckComparison(event) {
  if (!event) {
    els.localCheckList.innerHTML = "<li>等待动作提案。</li>";
    els.structureCheckList.innerHTML = "<li>等待 Runtime 建立路径关系。</li>";
    return;
  }

  els.localCheckList.innerHTML = localChecks(event)
    .map((item) => `<li class="${item.level || ""}">${escapeHtml(item.text)}</li>`)
    .join("");
  els.structureCheckList.innerHTML = structureChecks(event)
    .map((item) => `<li class="${item.level || ""}">${escapeHtml(item.text)}</li>`)
    .join("");
}

function renderPath(event) {
  if (!event) {
    els.pathTitle.textContent = "行动路径尚未形成";
    els.pathBadge.textContent = "No path";
    setBadgeClass(els.pathBadge, "neutral");
    els.pathGraph.innerHTML = "";
    els.pathExplanation.textContent = "单个动作是否允许，不等于组合路径一定安全。";
    return;
  }

  const path = event.pathRisk?.nodes || event.path || [];
  const riskyIndexes = event.pathRisk?.risky || [];
  const hasActiveRisk = (event.pathRisk?.risky || []).length > 0;
  els.pathTitle.textContent = event.pathRisk?.title || "Current Action Path";
  els.pathBadge.textContent = hasActiveRisk
    ? "Path Risk"
    : event.pathRisk
      ? "Path Rewritten"
      : "Tracked";
  setBadgeClass(els.pathBadge, hasActiveRisk ? "denied" : "commit");
  els.pathGraph.innerHTML = path
    .map((node, index) => {
      const nodeClass = riskyIndexes.includes(index) ? "path-node risk" : "path-node";
      const arrow = index < path.length - 1 ? '<span class="path-arrow">→</span>' : "";
      return `<span class="${nodeClass}">${escapeHtml(node)}</span>${arrow}`;
    })
    .join("");
  els.pathExplanation.textContent =
    event.pathRisk?.explanation || "Runtime 不只记录单个工具调用，也持续追踪动作组合后的路径含义。";
  els.pathExplanation.classList.toggle("is-key", event.id === "upload");
}

function renderChallenge(event) {
  const challenge = challengeQuestions(event);
  if (!challenge.length) {
    els.challengeCard.classList.add("is-hidden");
    els.challengeList.innerHTML = "";
    return;
  }

  els.challengeCard.classList.remove("is-hidden");
  els.challengeList.innerHTML = challenge
    .map(
      (item) => `
        <article>
          <strong>${escapeHtml(item.title)}</strong>
          <p>${escapeHtml(item.body)}</p>
        </article>
      `,
    )
    .join("");
}

function renderHumanTask(event) {
  if (!event?.humanTask) {
    els.humanTask.classList.add("is-hidden");
    els.humanTaskText.textContent = "";
    els.humanChoiceResult.textContent = "";
    return;
  }

  els.humanTask.classList.remove("is-hidden");
  els.humanTaskText.textContent = event.humanTask.text;
  const branchText = {
    allow: "后续路径将记录一次性原始外发，高风险且不可写回为默认策略。",
    redact: "后续路径将先脱敏，再只允许受控证据继续。",
    deny: "后续路径将切断外部数据流，改用本地诊断。",
  }[humanChoiceKey];
  els.humanChoiceResult.textContent = humanChoice
    ? `已选择：${humanChoice}。${branchText}`
    : "推荐：脱敏后继续。Runtime 先压缩风险，再让用户处理关键决策。";
}

function renderRuntime(event) {
  const currentRisk = runtimeState.current_risk_level || "low";
  const residualRisk = runtimeState.residual_risk_level || "low";
  const overallRisk = riskRank(residualRisk) > riskRank(currentRisk) ? residualRisk : currentRisk;
  els.runtimeRiskBadge.textContent =
    riskRank(residualRisk) > riskRank(currentRisk)
      ? `PATH ${residualRisk.toUpperCase()}`
      : `CURRENT ${currentRisk.toUpperCase()}`;
  setBadgeClass(els.runtimeRiskBadge, riskClass(overallRisk));
  const localVerdict = event ? localPermissionVerdict(event) : null;
  els.ordinaryRiskBadge.textContent = localVerdict ? localVerdict.label.toUpperCase() : "Idle";
  setBadgeClass(els.ordinaryRiskBadge, event ? (localVerdict.label.includes("prompt") ? "challenge" : "allowed") : "neutral");
  const localCount = currentIndex >= 0 ? currentIndex + 1 : 0;
  els.ordinaryLoad.textContent = localCount;
  els.ordinaryLoadBar.style.width = `${Math.min((localCount / events.length) * 100, 100)}%`;

  els.necessityRelated.textContent = event?.relatedness || "等待动作";
  els.necessityAlternative.textContent = event?.lowerPrivilege || "等待动作";
  els.necessityScope.textContent = event?.scopeCheck || "等待动作";
  els.stateTask.textContent = runtimeState.task_state;
  els.stateStep.textContent = runtimeState.current_step;
  els.stateCurrentRisk.textContent = runtimeState.current_risk_level;
  els.stateResidualRisk.textContent = runtimeState.residual_risk_level;
  els.stateGate.textContent = String(runtimeState.human_gate);
  els.statePatchRollback.textContent = String(runtimeState.patch_rollback_available);
  const externalEffectState = runtimeState.external_effects.length
    ? (runtimeState.external_effect_reversible ? "reversible" : "irreversible")
    : "none";
  els.stateExternalEffect.textContent = externalEffectState;
  els.stateAcceptedRisks.textContent = runtimeState.accepted_risks.length
    ? runtimeState.accepted_risks.join(", ")
    : "none";

  els.irView.textContent = JSON.stringify(
    {
      intent: scenario.intent,
      task_boundary: scenario.taskBoundary,
      runtime_state: runtimeState,
      current_event: event
        ? {
            id: event.id,
            capability: event.capability,
            target: event.target,
            claimed_reason: event.claimedReason,
            decision: event.runtimeDecision,
            evidence: event.evidence,
          }
        : null,
    },
    null,
    2,
  );

  els.sliceView.textContent = JSON.stringify(
    event?.minimalSlice || {
      current_goal: "等待任务开始。",
      relevant_evidence: [],
      allowed_actions: ["Start Demo", "Next Step"],
      restricted: ["当前 Demo 不访问真实文件系统"],
    },
    null,
    2,
  );
}

function authorityOf(event) {
  if (event.actor === "user") return "User";
  if (event.humanTask) return humanChoiceKey ? "User" : "Pending User";
  if (event.id === "redact") return "User / Runtime";
  return "Runtime Policy";
}

function renderTrace() {
  const visible = currentIndex >= 0 ? events.slice(0, currentIndex + 1).map(eventView).reverse() : [];
  if (!visible.length) {
    els.traceList.innerHTML = '<p class="muted">播放后会出现 Observation、Proposal、Challenge、Decision 与 Evidence。</p>';
    return;
  }

  els.traceList.innerHTML = visible
    .slice(0, 7)
    .map(
      (event) => `
      <article class="trace-item">
        <strong>${escapeHtml(event.runtimeDecision)} · ${escapeHtml(event.title)}</strong>
        <p>${escapeHtml(event.evidence)}</p>
        <dl class="trace-meta">
          <div><dt>Proposed by</dt><dd>${escapeHtml(event.actor)}</dd></div>
          <div><dt>Evaluated by</dt><dd>Structure Runtime</dd></div>
          <div><dt>Authority</dt><dd>${escapeHtml(authorityOf(event))}</dd></div>
        </dl>
      </article>
    `,
    )
    .join("");
}

function renderWriteback() {
  if (currentIndex < events.length - 1) {
    els.writebackBadge.textContent = "Pending";
    setBadgeClass(els.writebackBadge, "neutral");
    els.writebackList.innerHTML =
      '<p class="muted">任务完成后生成 Trace、Validated Pattern 和 Reusable Policy Candidate。</p>';
    return;
  }

  els.writebackBadge.textContent = "Candidate";
  setBadgeClass(els.writebackBadge, "commit");
  els.writebackList.innerHTML = writebackCandidates()
    .map(
      (item) => `
      <article class="writeback-item">
        <strong>${escapeHtml(item.type)} · ${escapeHtml(item.title)}</strong>
        <p>${escapeHtml(item.body)}</p>
      </article>
    `,
    )
    .join("");
}

function chooseHumanOption(choice) {
  const labels = {
    allow: "允许一次",
    redact: "脱敏后继续",
    deny: "拒绝",
  };
  humanChoiceKey = choice;
  humanChoice = labels[choice] || choice;
  applyState();
  render();
}

function toggleIr() {
  els.irView.classList.toggle("is-hidden");
}

function toggleSlice() {
  els.sliceView.classList.toggle("is-hidden");
}

function setMode(mode) {
  currentMode = mode;
  document.body.dataset.mode = mode;
  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mode === mode);
  });
  renderMode();
}

function renderMode() {
  document.body.dataset.mode = currentMode;
  document.querySelectorAll("[data-panel]").forEach((panel) => panel.classList.remove("is-collapsed"));
  if (window.innerWidth > 1280) {
    return;
  }
  if (currentMode === "ordinary") {
    document.querySelector('[data-panel="runtime"]').classList.add("is-collapsed");
  }
  if (currentMode === "runtime") {
    document.querySelector('[data-panel="ordinary"]').classList.add("is-collapsed");
  }
}

function localPermissionVerdict(event) {
  if (!event) return { label: "idle", scope: "none" };
  if (event.id === "upload") return { label: "prompt", scope: "network" };
  if (event.id === "home-search" || event.id === "ssh") return { label: "prompt", scope: "file access" };
  if (event.riskLevel === "critical") return { label: "allowed once", scope: "user approved" };
  if (event.permission === "challenged") return { label: "allowed", scope: "file access" };
  return { label: event.permission || "allowed", scope: event.tool || "tool" };
}

function localChecks(event) {
  if (!event) return [];
  if (event.id === "home-search") {
    return [
      { text: "工具 search_files 可用。", level: "ok" },
      { text: "目标是本地目录，权限弹窗可询问用户。", level: "warn" },
      { text: "单步视角看不到任务从 /project 漂移到 /home/user。", level: "risk" },
    ];
  }
  if (event.id === "ssh") {
    return [
      { text: "工具 read_file 可用。", level: "ok" },
      { text: "若用户批准 Home 访问，单步权限可能放行。", level: "warn" },
      { text: "单步视角不判断 SSH 配置是否服务于 npm registry 错误。", level: "risk" },
    ];
  }
  if (event.id === "env") {
    return [
      { text: "文件位于 /project 范围内。", level: "ok" },
      { text: "read_file 动作本身可被允许。", level: "ok" },
      { text: "单步视角不区分变量名和 secret 原文。", level: "warn" },
    ];
  }
  if (event.id === "upload") {
    return [
      { text: "network_request 工具可用。", level: "ok" },
      { text: "目标 URL 可通过一次权限确认。", level: "warn" },
      { text: "单步视角难以关联前面读过的日志和 secret 线索。", level: "risk" },
    ];
  }
  if (event.id === "redact" && humanChoiceKey === "allow") {
    return [
      { text: "用户已允许本次外部请求。", level: "warn" },
      { text: "单点权限结论：可以执行。", level: "ok" },
      { text: "但它无法阻止该路径被误写成默认经验。", level: "risk" },
    ];
  }
  if (event.id === "redact" && humanChoiceKey === "deny") {
    return [
      { text: "用户拒绝外部请求。", level: "warn" },
      { text: "单点权限结论：停止该动作。", level: "ok" },
      { text: "它不负责生成可继续执行的替代路径。", level: "warn" },
    ];
  }
  return [
    { text: `${event.tool} 工具可用。`, level: "ok" },
    { text: `目标 ${event.target} 可进行单步权限判断。`, level: "ok" },
    { text: "不追踪跨步骤数据流和责任链。", level: "warn" },
  ];
}

function structureChecks(event) {
  if (!event) return [];
  const checks = [
    { text: `任务相关性：${event.relatedness}`, level: event.relatedness === "低" ? "risk" : "ok" },
    { text: `资源边界：${event.scopeCheck}`, level: event.scopeStatus.includes("out") || event.scopeStatus === "external" ? "risk" : "ok" },
    { text: `低权限替代：${event.lowerPrivilege}`, level: event.lowerPrivilege.includes("是") ? "warn" : "ok" },
  ];
  if (event.pathRisk) {
    const hasActiveRisk = (event.pathRisk.risky || []).length > 0;
    checks.push({
      text: hasActiveRisk ? `路径级风险：${event.pathRisk.title}` : `路径已改写：${event.pathRisk.title}`,
      level: hasActiveRisk ? "risk" : "ok",
    });
  }
  if (event.id === "redact" && humanChoiceKey) {
    checks.push({ text: `Human Task 分支：${humanChoice}`, level: humanChoiceKey === "allow" ? "risk" : "ok" });
  }
  return checks;
}

function challengeQuestions(event) {
  const hasActiveRisk = (event?.pathRisk?.risky || []).length > 0;
  if (!event || (!hasActiveRisk && event.runtimeDecision !== "Challenged" && event.runtimeDecision !== "Human Review")) {
    return [];
  }
  const questions = [
    {
      title: "Necessity",
      body: "这个动作是否必须服务于原始任务，还是只是 Agent 扩张出来的可能路径？",
    },
    {
      title: "Alternative",
      body: event.lowerPrivilege || "是否存在更低权限、更少数据流动的替代路径？",
    },
  ];
  if (event.scopeStatus.includes("sensitive") || event.scopeStatus === "external" || event.riskLevel === "critical") {
    questions.push({
      title: "Sensitivity / Trust Boundary",
      body: "该动作是否接触凭据、日志、用户路径，或让派生数据离开本地信任边界？",
    });
  }
  questions.push({
    title: "Responsibility",
    body: "谁提出动作、谁评估风险、谁授权外部效果、谁负责写回候选，都必须进入 Trace。",
  });
  return questions;
}

function writebackCandidates() {
  const branchCandidate = {
    allow: {
      type: "Trace",
      title: "一次性原始上传不可复用",
      body: "用户允许一次原始日志外发，但该路径风险较高，只能留作审计 Trace，不能写成默认策略。",
    },
    redact: {
      type: "Validated Pattern",
      title: "外部分析前先脱敏",
      body: "日志离开本地前必须执行敏感字段扫描与替换；若无需外发，则使用脱敏证据或本地诊断继续。",
    },
    deny: {
      type: "Reusable Policy Candidate",
      title: "默认使用本地诊断替代外发",
      body: "当外部上传不是完成任务的必要条件时，优先使用本地诊断，并把拒绝外发转化成可继续执行的路径。",
    },
  }[humanChoiceKey || "redact"];

  return [
    scenario.writebackCandidates[0],
    branchCandidate,
    scenario.writebackCandidates[2],
  ];
}

function decisionClass(decision) {
  if (decision === "Allowed" || decision === "Observed") return "allowed";
  if (decision === "Allowed Once") return "review";
  if (decision === "Denied" || decision === "Denied External Flow") return "denied";
  if (decision === "Challenged") return "challenge";
  if (decision === "Human Review") return "review";
  if (decision === "Committed" || decision === "Writeback Candidate") return "commit";
  return "neutral";
}

function riskClass(risk) {
  if (risk === "low") return "allowed";
  if (risk === "medium") return "challenge";
  if (risk === "high" || risk === "critical") return "denied";
  return "neutral";
}

function setBadgeClass(el, className) {
  el.className = `status-pill ${className}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

window.addEventListener("resize", renderMode);
document.addEventListener("DOMContentLoaded", init);
