# Feature Specification: 完整认证系统 + 文章管理 REST API

**Feature Branch**: `001-auth-articles-api`
**Created**: 2025-06-20
**Status**: Draft
**Input**: 生产级 REST API: JWT 认证 (signup, signin, me, logout, refresh, update-profile, forget-pwd, reset-pwd, send-otp) + 简单文章管理 (CRUD)

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 用户注册与邮箱验证 (Priority: P1)

新用户可以通过邮箱+密码注册账户，系统发送验证邮件（OTP），用户验证后激活账户，可立即登录。

**Why this priority**: 这是系统的入口，所有后续功能的基础。没有注册就没有用户。

**Independent Test**: 使用测试邮箱注册 → 收到 OTP → 验证 → 成功登录获取 JWT。

**Acceptance Scenarios**:

1. **Given** 未注册的邮箱, **When** POST `/api/auth/signup` 带有效邮箱密码, **Then** 返回 201, 创建用户(未验证), 发送 OTP 邮件
2. **Given** 已注册的邮箱, **When** POST `/api/auth/signup`, **Then** 返回 409 Conflict
3. **Given** 收到6位 OTP 码, **When** POST `/api/auth/verify-otp` 带正确 OTP, **Then** 返回 200, 邮箱标记为已验证
4. **Given** 无效 OTP, **When** POST `/api/auth/verify-otp`, **Then** 返回 400, OTP 错误
5. **Given** 已验证用户, **When** POST `/api/auth/signin` 带正确密码, **Then** 返回 200, 包含 access_token (15min) + refresh_token (7d)

---

### User Story 2 - 文章增删改查 (Priority: P1)

已认证用户可以创建、查看、更新、删除自己的文章；未认证用户可以查看已发布的文章。

**Why this priority**: 核心业务功能，展示完整的 CRUD + 权限控制模式。

**Independent Test**: 登录后创建文章 → 查看/更新/删除 → 退出登录查看公开文章。

**Acceptance Scenarios**:

1. **Given** 已认证用户, **When** POST `/api/articles` 带文章数据, **Then** 创建文章(草稿状态), 返回 201 + 文章数据
2. **Given** 已认证用户, **When** GET `/api/articles/:id`, **Then** 返回文章详情(自己的或已发布的)
3. **Given** 文章作者, **When** PUT `/api/articles/:id` 更新内容, **Then** 文章更新, 返回 200
4. **Given** 文章作者, **When** DELETE `/api/articles/:id`, **Then** 文章软删除或硬删除, 返回 204
5. **Given** 未认证用户, **When** GET `/api/articles`, **Then** 仅返回已发布文章的列表(分页)
6. **Given** 未认证用户, **When** POST `/api/articles`, **Then** 返回 401 Unauthorized

---

### User Story 3 - Token 刷新与登出 (Priority: P1)

用户的访问令牌（access_token）过期后，可使用刷新令牌（refresh_token）获取新的令牌对；登出时撤销刷新令牌。

**Why this priority**: JWT 标准流程必需，保证安全性与用户体验。

**Independent Test**: 手动使 access_token 过期 → 使用 refresh_token 刷新 → 获取新令牌；登出后 refresh_token 失效。

**Acceptance Scenarios**:

1. **Given** 有效 refresh_token, **When** POST `/api/auth/refresh`, **Then** 返回新 access_token + 新 refresh_token, 旧 refresh_token 失效
2. **Given** 已撤销/过期 refresh_token, **When** POST `/api/auth/refresh`, **Then** 返回 401, 需重新登录
3. **Given** 已认证用户, **When** POST `/api/auth/logout`, **Then** 当前 refresh_token 失效, 返回 204
4. **Given** 无权限用户, **When** 访问受保护端点, **Then** 返回 401 with `error: "token_invalid"`

---

### User Story 4 - 密码重置 (Priority: P2)

忘记密码的用户可通过邮箱申请重置，系统发送 OTP，验证后允许设置新密码。

**Why this priority**: 安全必需功能，但使用频率低，不影响核心流程。

**Independent Test**: 提交邮箱 → 收 OTP → 验证 → 重置密码 → 用新密码登录。

**Acceptance Scenarios**:

1. **Given** 已注册且已验证的邮箱, **When** POST `/api/auth/forgot-password`, **Then** 发送 OTP 邮件, 返回 200
2. **Given** 未注册邮箱, **When** POST `/api/auth/forgot-password`, **Then** 返回 200 (不泄露信息, 防信息枚举)
3. **Given** 有效 OTP + 新密码, **When** POST `/api/auth/reset-password`, **Then** 密码更新, 返回 200
4. **Given** 无效 OTP, **When** POST `/api/auth/reset-password`, **Then** 返回 400
5. **Given** OTP 过期, **When** POST `/api/auth/reset-password`, **Then** 返回 400, 需重新申请

---

### User Story 5 - 个人资料管理 (Priority: P2)

已认证用户可以查看和更新自己的个人信息（姓名、头像等）。

**Why this priority**: 增强用户体验，但非核心业务。

**Independent Test**: 登录后 GET `/api/me` 查看资料；PUT 更新姓名/头像。

**Acceptance Scenarios**:

1. **Given** 已认证用户, **When** GET `/api/me`, **Then** 返回用户信息(不含密码哈希)
2. **Given** 已认证用户, **When** PUT `/api/me` 带有效数据, **Then** 信息更新, 返回 200
3. **Given** 已认证用户, **When** PUT `/api/me` 带无效邮箱, **Then** 返回 400 验证错误

---

### Edge Cases

- **注册洪水攻击**: 同一 IP 1 小时内最多 5 次 signup 请求
- **暴力破解**: 同一 IP/邮箱 15 分钟内 signin 失败 5 次 → 锁定 15 分钟
- **JWT 篡改**: 签名无效/过期 → 401
- **Refresh Token 重放**: 已使用的 refresh_token 不能再次使用 → 401
- **并发更新**: 两个请求同时更新同一文章 → 后写覆盖或乐观锁冲突（返回 409）
- **软删除**: 删除的文章仍可恢复（保留数据 30 天）vs 硬删除？
- **OTP 轰炸**: 同一邮箱 1 小时内最多申请 5 次 OTP
- **文章 Slug 冲突**: 标题重复 → 自动追加后缀 (my-article-1, my-article-2)
- **数据库连接失败**: D1 不可用 → 503 + 友好错误信息
- **边界值**: 超长标题(>200字符)、超大内容(>1MB)、特殊字符(SQL/XSS 注入尝试)
- **时区处理**: 所有时间戳使用 UTC，客户端转换
- **冷启动**: Worker 首次启动，DB 连接延迟影响响应时间

---

## Requirements *(mandatory)*

### Functional Requirements

#### 认证模块

- **FR-AUTH-001**: 系统 MUST 允许未注册用户通过邮箱+密码注册（/api/auth/signup）
- **FR-AUTH-002**: 系统 MUST 发送 6 位数字 OTP 到注册邮箱用于验证（Resend 邮件服务）
- **FR-AUTH-003**: 系统 MUST 验证 OTP（/api/auth/verify-otp）并标记邮箱为已验证
- **FR-AUTH-004**: 系统 MUST 允许已验证用户登录（/api/auth/signin）并返回双 Token（access + refresh）
- **FR-AUTH-005**: 系统 MUST 使用 HS256 算法签名 JWT（secret 来自 Wrangler 变量）
- **FR-AUTH-006**: Access Token 有效期 MUST 为 15 分钟；Refresh Token 有效期 MUST 为 7 天
- **FR-AUTH-007**: 系统 MUST 实现 Refresh Token 旋转：每次刷新颁发新 refresh_token，旧令牌立即失效
- **FR-AUTH-008**: 系统 MUST 允许用户登出（/api/auth/logout），撤销当前 refresh_token
- **FR-AUTH-009**: 系统 MUST 允许用户刷新 Token（/api/auth/refresh），验证有效 refresh_token 后返回新双 Token
- **FR-AUTH-010**: 系统 MUST 保护所有认证相关端点免受未授权访问（除 signup/verify-otp 外）
- **FR-AUTH-011**: 系统 MUST 支持密码重置流程：提交邮箱（/api/auth/forgot-password）→ 收 OTP → 重置（/api/auth/reset-password）
- **FR-AUTH-012**: 系统 MUST 对以下操作实施速率限制：
  - 全局: 100 请求/分钟/IP
  - Signin: 5 次失败/15 分钟/IP
  - Signup: 5 次/小时/IP
  - OTP 申请: 5 次/小时/邮箱
- **FR-AUTH-013**: 系统 MUST 记录安全事件（登录失败、密码重置、令牌刷新）到结构化日志
- **FR-AUTH-014**: 密码 MUST 使用 bcryptjs 哈希存储（cost factor >= 11）

#### 文章模块

- **FR-ARTICLE-001**: 系统 MUST 允许已认证用户创建文章（/api/articles POST），初始状态为 draft
- **FR-ARTICLE-002**: 创建的文章 MUST 包含: title, content, slug (唯一), status (draft/published/archived), user_id
- **FR-ARTICLE-003**: 系统 MUST 自动生成文章 slug（从标题 sanitize + 数字后缀防冲突）
- **FR-ARTICLE-004**: 系统 MUST 允许作者更新自己的文章（/api/articles/:id PUT）
- **FR-ARTICLE-005**: 系统 MUST 允许作者删除自己的文章（/api/articles/:id DELETE）→ 硬删除
- **FR-ARTICLE-006**: 系统 MUST 提供文章列表（/api/articles GET）→ 仅返回 status='published' 的文章（支持分页 page/limit）
- **FR-ARTICLE-007**: 系统 MUST 提供单篇文章详情（/api/articles/:id GET）→ 返回 draft 仅限作者
- **FR-ARTICLE-008**: 系统 MUST 支持文章发布：PUT 更新 status 为 'published' 并设置 published_at
- **FR-ARTICLE-009**: 未认证用户可查看已发布文章列表和详情，但不能增删改
- **FR-ARTICLE-010**: 访问他人文章时，若未发布或无权限，返回 404（不泄露存在性）
- **FR-ARTICLE-011**: 文章内容过虑 XSS（Zod 验证 + HTML sanitize 如果需要）

#### 用户资料模块

- **FR-PROFILE-001**: 系统 MUST 提供当前用户信息端点（/api/me GET）要求认证
- **FR-PROFILE-002**: 系统 MUST 允许用户更新个人资料（/api/me PUT）→ 更新 name, avatar_url
- **FR-PROFILE-003**: 更新时邮箱不可修改（如需修改邮箱走重新验证流程 - 未来扩展）
- **FR-PROFILE-004**: GET /api/me 返回数据不得包含 password_hash

#### 系统模块

- **FR-SYS-001**: 系统 MUST 提供 /health 端点（GET）返回 { status: 'ok', timestamp } 用于健康检查
- **FR-SYS-002**: 系统 MUST 生成 OpenAPI 3.1 规范（/openapi.json 和 /docs UI）并自动验证请求/响应
- **FR-SYS-003**: 所有错误响应必须遵循统一格式：`{ error: string, message: string, details?: object }`
- **FR-SYS-004**: 系统 MUST 记录结构化 JSON 日志（timestamp, level, trace_id, user_id, endpoint, duration_ms）
- **FR-SYS-005**: 系统 MUST 设置 CORS 头（ALLOWED_ORIGINS 来自 Wrangler 变量）
- **FR-SYS-006**: 所有数据库访问必须使用参数化查询（防 SQL 注入）

#### Email Service (Resend)

- **FR-EMAIL-001**: 系统 MUST 使用 Resend API (resend.com) 发送 transactional emails
- **FR-EMAIL-002**: Resend API key 必须存储为 Wrangler secret `RESEND_API_KEY`，绝不硬编码
- **FR-EMAIL-003**: 发送 OTP 邮件必须使用专用模板（见邮件规范），包含 6 位数字码和过期时间
- **FR-EMAIL-004**: OTP 邮件主题: "【Your App】验证您的邮箱" 或 "【Your App】重置密码"
- **FR-EMAIL-005**: 邮件内容必须包含:
  - 清晰的 6 位 OTP 码（大字体显示）
  - 过期时间提示（"10分钟内有效"）
  - 安全提醒（"不要分享给他人"）
  - 应用名称和联系信息
- **FR-EMAIL-006**: 系统 MUST 记录邮件发送日志（to, purpose, resendId, status）用于调试
- **FR-EMAIL-007**: Resend 调用失败必须优雅降级（log error, continue flow）不阻塞用户流程
- **FR-EMAIL-008**: From address 必须使用已验证的域名（通过 Resend dashboard 验证）
- **FR-EMAIL-009**: 支持 HTML + 文本双格式邮件（Resend 自动处理）
- **FR-EMAIL-010**: 邮件发送必须设置 `reply_to` 为应用支持邮箱

**Email Templates**:

1. **邮箱验证 (email_verify)**:
```
Subject: 验证您的邮箱 - Worker Auth API

HTML Body:
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h1>验证您的邮箱</h1>
  <p>感谢注册！请在下方输入 6 位验证码完成邮箱验证：</p>
  <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 20px 0;">
    {otp}
  </div>
  <p>该验证码 10 分钟内有效。</p>
  <p>如果您没有注册，请忽略此邮件。</p>
  <hr>
  <p style="color: #666; font-size: 12px;">
    Worker Auth API<br>
    此邮件由系统自动发送，请勿直接回复。
  </p>
</div>
```

2. **密码重置 (password_reset)**:
```
Subject: 重置您的密码 - Worker Auth API

HTML Body:
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h1>重置密码</h1>
  <p>您（或他人）请求重置账户密码。请使用下方验证码设置新密码：</p>
  <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 20px 0;">
    {otp}
  </div>
  <p>该验证码 10 分钟内有效。</p>
  <p>如果这不是您发起的请求，请忽略此邮件，您的账户仍然是安全的。</p>
  <hr>
  <p style="color: #666; font-size: 12px;">
    Worker Auth API<br>
    此邮件由系统自动发送，请勿直接回复。
  </p>
</div>
```

**Resend API 调用示例**:
```typescript
const response = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${RESEND_API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    from: 'Worker Auth API <noreply@yourdomain.com>', // 需在 Resend 验证域名
    to: [email],
    subject: subject,
    html: htmlTemplate,
    text: textTemplate, // 纯文本版本（可选）
    reply_to: 'support@yourdomain.com',
  }),
});

const data = await response.json();
if (!response.ok) {
  throw new Error(`Resend error: ${data.message}`);
}
return data; // { id: 'em_xxx', ... }
```

---

### Key Entities

**User**:
- id (uuid PK)
- email (unique, indexed)
- email_verified (boolean)
- password_hash (bcrypt)
- name (string, nullable)
- avatar_url (string, nullable)
- created_at, updated_at (datetime)

**Article**:
- id (uuid PK)
- user_id (FK → users.id, indexed, ON DELETE CASCADE)
- title (string, max 200)
- slug (unique, indexed)
- content (text)
- excerpt (string, nullable, auto-generated from content)
- status (enum: 'draft' | 'published' | 'archived')
- published_at (datetime, nullable)
- created_at, updated_at (datetime)

**RefreshToken**:
- id (uuid PK)
- user_id (FK → users.id, indexed)
- token_hash (bcrypt, unique)
- expires_at (datetime, indexed)
- revoked_at (datetime, nullable)
- created_at (datetime)

**OTPCode**:
- id (uuid PK)
- email (indexed)
- code (6-digit string, indexed)
- expires_at (datetime, indexed)
- used_at (datetime, nullable)
- created_at (datetime)

**RateLimit** (KV-based, not DB table):
- Key: `rl:{ip}` 或 `rl:user:{userId}`
- Value: `{ count: number, reset: timestamp }`
- TTL per window

---

### Non-Functional Requirements

- **NFR-SEC-001**: 密码哈希成本因子 >= 11，计算时间 ~100ms
- **NFR-PERF-001**: API p95 响应时间: 简单查询 <200ms, 复杂查询 <500ms
- **NFR-PERF-002**: Worker 冷启动时间 <50ms（bundle <200KB gzipped）
- **NFR-PERF-003**: 单请求最多 5 次 D1 查询（防 N+1）
- **NFR-PERF-004**: 高频数据（用户资料、热门文章）KV 缓存 5 分钟
- **NFR-AVAIL-001**: 99.9% 可用性（Cloudflare SLA 保证）
- **NFR-COMP-001**: OpenAPI 3.1 规范必须与代码 100% 同步（chanfana 自动生成）
- **NFR-TEST-001**: 单元测试覆盖率 >= 90%, 集成测试覆盖所有 API endpoints
- **NFR-DEPLOY-001**: 支持零停机部署（多个版本并行运行，流量切换）
- **NFR-LOG-001**: 结构化日志必须包含 trace_id 用于请求追踪
- **NFR-LOG-002**: 错误日志必须包含堆栈信息
- **NFR-RATE-001**: 分布式速率限制必须跨越 Workers 实例（使用 KV）

---

## API Response Format (统一响应格式)

### Success Response (成功响应)

所有成功响应必须遵循以下格式：

```json
{
  "success": true,
  "code": 200,
  "message": "用户信息获取成功",
  "data": {
    // 实际业务数据
  }
}
```

**字段说明**:
- `success`: boolean, 必须为 `true`
- `code`: number, HTTP 状态码 (如 200, 201, 204)
- `message`: string, 人类可读的消息（建议使用 key 便于 i18n）
- `data`: object | array | null, 响应体主体（可以是任何 JSON 类型）

**示例**:
```json
{
  "success": true,
  "code": 200,
  "message": "用户信息获取成功",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "email": "test@example.com",
    "name": "张三"
  }
```

### Error Response (错误响应)

所有错误响应必须遵循以下格式：

```json
{
  "success": false,
  "code": 422,
  "message": "验证失败",
  "errors": {
    "email": ["邮箱字段是必需的。"],
    "password": ["密码长度至少8位"]
  }
}
```

**字段说明**:
- `success`: boolean, 必须为 `false`
- `code`: number, HTTP 状态码 (4xx 客户端错误, 5xx 服务器错误)
- `message`: string, 概括性错误消息（用于日志和前端提示）
- `errors`: object (可选), 字段级验证错误映射 `{ field: [error messages] }`

**示例**:
```json
{
  "success": false,
  "code": 401,
  "message": "认证失败"
}
```

```json
{
  "success": false,
  "code": 422,
  "message": "请求参数验证失败",
  "errors": {
    "email": ["邮箱格式不正确"],
    "password": ["密码必须包含至少一个大写字母"]
  }
}
```

### Paginated Response (分页响应)

分页列表接口必须使用此格式：

```json
{
  "success": true,
  "code": 200,
  "message": "success",
  "data": {
    "items": [
      { "id": 1, "title": "文章1" },
      { "id": 2, "title": "文章2" }
    ],
    "meta": {
      "current_page": 1,
      "per_page": 15,
      "last_page": 10,
      "has_more": true,
      "total": 150,
      "from": 1,
      "to": 15
    }
  }
}
```

**Meta 字段说明**:
- `current_page`: number, 当前页码 (从 1 开始)
- `per_page`: number, 每页数量
- `last_page`: number, 最后一页页码
- `has_more`: boolean, 是否有更多页
- `total`: number, 总记录数
- `from`: number, 当前页第一条记录的序号 (1-based)
- `to`: number, 当前页最后一条记录的序号

**分页查询参数**:
- `page` (query, 默认 1)
- `limit` (query, 默认 15, 最大 100)

### HTTP Status Codes

| Code | 说明 | 使用场景 |
|------|------|----------|
| 200 | OK | 成功请求，返回数据 |
| 201 | Created | 资源创建成功 |
| 204 | No Content | 成功但无返回体 (如登出、删除) |
| 400 | Bad Request | 请求参数无效 ( Zod 验证失败 → 422 更合适 ) |
| 401 | Unauthorized | 未认证或 token 无效/过期 |
| 403 | Forbidden | 无权限 (如操作他人资源) |
| 404 | Not Found | 资源不存在 |
| 409 | Conflict | 资源已存在 (如重复邮箱) |
| 422 | Unprocessable Entity | 验证失败 (推荐用于 Zod 验证错误) |
| 429 | Too Many Requests | 速率限制 |
| 500 | Internal Server Error | 服务器内部错误 |
| 503 | Service Unavailable | 服务暂时不可用 (DB 连接失败等) |

**统一错误处理要求**:
- 所有 4xx/5xx 错误必须返回 `{ success: false, code, message, errors? }`
- 验证错误 (422) 必须包含 `errors` 字段，提供字段级错误详情
- 认证/授权错误 (401/403) 不泄露敏感信息，messages 为通用提示
- 服务器错误 (500/503) 记录详细日志到结构化日志，但返回通用消息给用户

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-TEST-001**: 所有 API endpoints 有对应的 Vitest 单元测试（覆盖率 >= 90%）
- **SC-TEST-002**: 所有用户场景有 Miniflare 集成测试（end-to-end 流程验证）
- **SC-PERF-001**: 压测 1000 并发用户时，p95 响应 <500ms，错误率 <0.1%
- **SC-SEC-001**: 通过 OWASP ZAP 基础扫描，无高危漏洞（SQLi, XSS, JWT 配置错误）
- **SC-SEC-002**: 密码重置 OTP 邮件 10 分钟内送达率 >= 95%（Resend SLA）
- **SC-API-001**: /docs Swagger UI 可用，所有请求/响应 schema 匹配实现
- **SC-DEPLOY-001**: 从 main 合并到 staging 部署时间 <5 分钟，生产审批到部署 <30 分钟
- **SC-OBS-001**: 生产错误可在 5 分钟内通过结构化日志定位（trace_id 有效）
- **SC-ERROR-001**: 所有客户端错误（4xx）返回可读的 error code + message
- **SC-INTEGRATION-001**: Refresh Token 旋转通过率 100%（重放攻击测试通过）
- **SC-COMPAT-001**: API v1 向后兼容性保证（添加新字段不破坏旧客户端）

---

**END OF SPECIFICATION**
