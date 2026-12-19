# Skip / Skipppay 平台实施规格

域名入口：`https://ls0723.cn/skipai/`
代码仓库：`As0723/pay-page`
产品名称：
- Skip：免费版 AI 任务助手
- Skipppay：收费版 AI 任务执行服务

## 1. 产品定位

Skip 不是一个仅能聊天的页面，也不是通过更改模型名称创造出的全新基础大模型。它是一个 AI Agent 平台：由一个或多个模型负责理解、规划和生成内容，由服务端任务引擎调用已授权的工具完成真实工作。模型供应商可替换或组合；对外产品品牌固定为 Skip / Skipppay。

系统必须明确区分：
- 模型能生成建议或代码；
- 工具确实执行了操作；
- 外部平台确认了结果。

只有收到外部平台的成功回执、部署状态或可验证记录，才可显示“已完成”。

## 2. 版本与定价

### Skip 免费版
- ¥0。
- 需求分析、任务拆解、资料清单、配置/代码草案、操作说明。
- 对已开放且无需额外付费资源的工具，可提供有限自动执行。
- 对商户实名认证、合同签署、短信/邮件验证码、支付授权、域名所有权验证、资金操作等，必须由用户在官方平台完成。
- 用户完成后通过任务 ID / 继续指令恢复同一任务。

### Skipppay 收费版
- 永久版：¥1,000，一次购买，永久权限。
- 两次包：¥1,500，发放2次任务额度。
- 积分：¥750 / 1积分；每次完整任务核销2积分。
- 任务执行前展示预计消耗；用户确认后预扣额度；成功完成后核销。任务失败或系统原因中止时按明确的退款/返还规则处理，不能重复扣费。
- 积分不足时阻止收费任务启动，提供购买积分入口；账户钱包可充值并显示余额、订单、消费与退款流水。
- 必须定义“完整任务”的计费边界：一个用户目标对应一个主任务；同一主任务内的自动重试、步骤和人工授权等待不重复扣次。用户主动发起的新目标才创建新任务。

### 价格一致性
¥1,500 = 2积分 × ¥750/积分。每个任务扣2积分，因此两次包与2积分包的权益一致。永久版和次数包不可同时默认叠加，账户应记录不同 entitlement。

## 3. 自动执行原则

任务生命周期：
1. 用户提交目标。
2. Agent 解析目标，创建任务计划和 task_id。
3. 资料检查：缺少非敏感资料时向用户询问；绝不要求用户在聊天中提交密码、短信验证码、私钥或完整银行卡信息。
4. 工具执行：只使用用户已授权且符合平台规则的连接器。
5. 人工授权关口：遇到 KYC、签约、商户开通、OAuth 授权、资金扣款、发布/删除等高影响动作时暂停。返回官方平台链接、具体操作步骤、需要完成的项目和继续指令。
6. 用户点击“我已完成/继续”后，Agent 读取任务状态并验证前置条件，再继续执行。
7. 完成后做部署/接口/支付回调验证，交付真实 URL、截图或日志引用。
8. 失败时说明失败阶段、可恢复步骤和是否产生费用。

任务状态建议：
`draft → planning → waiting_for_user → ready → running → verifying → completed`
以及 `failed`, `canceled`, `refunded`。

## 4. 支付宝 Video Pay 示例流程

“支付宝 Video Pay”具体产品名称、开放地区、商户准入和 API 方案必须以支付宝当前官方商户文档和用户账户后台显示为准。Agent 不得臆造开通入口或 API 字段。

可自动化部分（前提是用户授权）：
- 识别业务模式、网站域名、主体地区和收款场景。
- 检查资料完整性，生成接入架构和前后端代码。
- 生成回调地址、订单状态机、验签逻辑、幂等处理和测试清单。
- 在已连接的 GitHub/Vercel/服务器中提交代码、部署并运行测试。
- 监控支付回调并验证订单状态。

必须由用户完成的部分：
- 商户主体认证、KYC、合同/费率确认、账户绑定、支付产品开通和官方授权。
- 任何需要本人登录、短信验证码、签名设备或资金授权的步骤。
- 不能绕过支付宝审核或替用户伪造商户资质。

## 5. 建议系统架构

- Web：现有 `public/skipai/index.html` 仅作为产品展示/前端入口。
- API：Node.js / TypeScript 服务，统一认证、会话、任务和计费 API。
- Agent Orchestrator：模型路由、工具选择、步骤执行、任务恢复、重试策略。
- Model Gateway：服务端保存模型供应商密钥；支持多个 OpenAI-compatible 或官方 SDK 适配器。浏览器不得保存供应商密钥。
- Tool Registry：GitHub、Vercel、DNS、云服务、支付平台等连接器；每个连接器按最小权限 OAuth/token 授权。
- Queue/Worker：长任务异步执行、超时控制、重试和审计。
- Database：PostgreSQL；订单、钱包和积分账本必须使用事务与幂等键。
- Storage：加密保存任务产物；密钥进入 Secret Manager/KMS，不写入日志。
- Observability：任务步骤日志、错误追踪、部署状态、费用与告警。

## 6. 核心数据表

- users：用户身份、邮箱/手机号验证状态、创建时间。
- model_providers：服务端模型供应商配置引用（密钥本身放 Secret Manager）。
- tasks：task_id、owner_id、goal、plan、status、version、created_at、updated_at。
- task_steps：task_id、step_no、tool_name、input_summary、status、output_ref、error_code。
- approvals：task_id、approval_type、official_url、instructions、status、expires_at。
- entitlements：owner_id、plan_type、lifetime_enabled、remaining_runs、credit_balance。
- orders：order_id、owner_id、product_code、amount、currency、status、provider_trade_no、idempotency_key。
- wallet_ledger：owner_id、delta、entry_type、order_id、task_id、balance_after；只追加，不直接改历史。
- usage_reservations：task_id、reserved_runs、reserved_credits、status；防止重复扣费。
- audit_logs：actor、action、resource、timestamp、result。

## 7. 必需 API 草案

- POST /api/auth/register
- POST /api/auth/login
- GET /api/me
- POST /api/tasks
- GET /api/tasks/:taskId
- POST /api/tasks/:taskId/continue
- POST /api/tasks/:taskId/approve
- POST /api/billing/orders
- POST /api/billing/webhooks/alipay
- GET /api/wallet
- GET /api/wallet/ledger
- POST /api/wallet/topups
- GET /api/models

支付 webhook 必须验签、校验金额/币种/商户订单号、幂等入账；不能仅凭前端“支付成功”跳转增加余额。

## 8. 安全和合规要求

- 密码采用 Argon2id 或 bcrypt；启用 MFA/邮箱验证与会话撤销。
- 模型和平台密钥仅服务端加密保存，绝不写入前端 localStorage。
- OAuth 最小权限；高风险动作逐次确认。
- 任务工具执行需沙箱、命令白名单、资源限制和审计。
- 对模型提示注入、网页恶意内容、数据外泄和 SSRF 做防护。
- 订单、积分和任务扣费使用数据库事务、幂等键和不可变账本。
- 提供隐私政策、服务条款、退款规则、数据删除/导出流程。
- 生产环境需要 PostgreSQL、备份、监控、告警、速率限制和安全测试。

## 9. 当前仓库实际状态

当前已提交：
- Skip / Skipppay 产品介绍和模式切换页面。
- 定价展示：免费、¥1,000永久版、¥1,500两次包、¥750/积分。
- 对“未接入”的任务引擎、钱包和购买按钮明确显示未开通，避免虚假承诺。

尚未完成：
- 真正的多模型服务端路由与 Agent 执行器。
- 登录/用户数据库/任务恢复/连接器授权。
- PostgreSQL 钱包、订单、积分核销。
- 支付宝商户支付产品接入、支付回调验签和退款。
- 生产安全审计与端到端测试。

**上线限制：**当前前端是产品预览，不得宣传为已能自动完成所有平台接入，也不得收取真实费用，直到后端、支付与安全能力通过验收。
