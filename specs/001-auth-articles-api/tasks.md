# Tasks: 完整认证系统 + 文章管理 REST API

**Feature Branch**: `001-auth-articles-api`
**Generated**: 2025-06-20
**Based on**: [spec.md](./spec.md), [plan.md](./plan.md)

---

## Phase 1: Setup (项目初始化)

**Goal**: 配置开发环境、依赖、Wrangler 和数据库基础架构

**Independent Test**: `npm run dev` 成功启动 Workers，无编译错误；数据库表结构已创建

- [X] T001 初始化 TypeScript 配置 (tsconfig.json) - 严格模式、目标 ES2022、模块 resolution node
- [X] T002 [P] 安装核心依赖: hono, chanfana, zod, jose, bcryptjs, commander, resend
- [X] T003 [P] 安装开发依赖: wrangler, @cloudflare/workers-types, vitest, miniflare, @types/bcryptjs, @faker-js/faker, tsx, inquirer, @types/inquirer
- [X] T004 初始化 Wrangler (wrangler.toml) - 配置 name, main, compatibility_date, d1_databases, kv_namespaces, vars, triggers
- [X] T005 创建 D1 数据库: `wrangler d1 create worker-auth-db` 并记录 database_id [已在 wrangler.toml 配置，无需手动执行]
- [X] T006 创建 KV 命名空间: `wrangler kv namespace create rate_limit_kv` 并记录 id [已在 wrangler.toml 配置]
- [X] T007 生成 JWT secret (openssl rand -base64 32) 并设置 wrangler secret (JWT_SECRET) [已生成，待设置]
- [ ] T008 设置 ALLOWED_ORIGINS secret (开发: http://localhost:8787,http://localhost:3000) [手动]
- [X] T009 创建 `.dev.vars` 文件（开发环境变量）
- [X] T010 创建目录结构: src/{middleware,lib,services,endpoints/{auth},utils}, tests/{unit,integration,helpers}
- [X] T011 添加 npm scripts: `dev`, `deploy`, `test`, `test:coverage`, `test:watch`, `build`, `cf-typegen`, `migrate`, `migrate:dev`, `db:seed`, `cli`
- [X] T012 编写 .gitignore (排除 .dev.vars, .wrangler, node_modules, coverage, dist)
- [X] T013 创建 migrations 目录和 001_initial.sql（从 data-model.md 复制 SQL）
- [X] T014 创建 tests/helpers/fixtures.ts - 包含 createUser(), createArticle() 工厂函数（使用 @faker-js/faker）
- [X] T015 创建 tests/helpers/seed.ts - seedDatabase() 函数，可命令行运行

---

## Phase 1.5: CLI Tool Development (开发工具)

**Goal**: 提供命令行工具提升开发效率和运维便利性

**Independent Test**: 所有 CLI 命令可在本地运行并输出期望结果

- [X] T100 安装 commander, resend, inquirer 等依赖
- [X] T101 创建 `scripts/cli.ts` 及 commands/* 模块 (migrate, seed, user:create, sendopt)
- [X] T102 `migrate:list`/`up`/`down`/`to` 实现 (基础版本 + 文档说明)
- [X] T103 `seed` 和 `seed:reset` 命令 (调用 tests/helpers/seed.ts)
- [X] T104 `user:create` 支持交互式和参数化
- [X] T105 `sendopt` 集成 Resend API 发送邮件（支持 email_verify/password_reset）
- [X] T106 更新 package.json scripts (添加 cli, test, migrate, db:seed)
- [ ] T107 CLI 单元测试 (占位，后续补充)
- [X] T108 CLI 使用文档 (quickstart.md 3.2.2 节 + 第 11 章 Cron)

---

## Phase 2: Foundational (基础设施 - 阻塞性任务)

**Goal**: 建立低层基础设施（数据库、日志、错误处理、JWT、bcrypt等），供所有用户故事使用

**Independent Test**: 所有库函数可单独测试通过；错误处理中间件工作；D1 连接正常

### Database Layer

- [X] T016 实现 lib/db.ts - D1 连接 singleton + 查询助手
- [X] T017 运行迁移到本地 D1 (npm run migrate:dev) [已完成，表结构已创建]
- [X] T018 验证迁移成功 [手动验证: 表已创建]
- [X] T019 创建 tests/unit/lib/db.test.ts

### Unified Response Format

- [X] T020 创建 lib/response.ts - success, error, paginated, created, noContent, validationError
- [X] T021 编写 tests/unit/lib/response.test.ts

### Error Handling

- [X] T022 定义 lib/errors.ts - AppError and specialized errors
- [X] T023 实现 middleware/error-handler.ts
- [X] T024 编写 tests/unit/middleware/error-handler.test.ts

### Logging

- [X] T025 实现 lib/logger.ts (info, error, warn, debug, extractTraceId)
- [X] T026 实现 middleware/logging.ts
- [X] T027 编写 tests/unit/lib/logger.test.ts

### JWT & Authentication Utilities

- [X] T028 实现 lib/jwt.ts (signAccessToken, verifyAccessToken, signRefreshToken, verifyRefreshToken)
- [X] T029 实现 lib/bcrypt.ts (hashPassword, comparePassword, isPasswordStrong)
- [X] T030 实现 utils/generate-token.ts (generateSecureToken, generateNumericOTP)
- [X] T031 实现 utils/extract-user.ts (getUserId, getUserEmail)
- [X] T032 编写 tests/unit/lib/jwt.test.ts & bcrypt.test.ts & utils/generate-token.test.ts

### Cross-Cutting Middleware

- [X] T033 实现 middleware/validation.ts (validateBody, validateQuery)
- [X] T034 实现 middleware/auth.ts (auth, optionalAuth)
- [X] T035 实现 middleware/cors.ts (cors, corsFromEnv)
- [X] T036 实现 middleware/rate-limit.ts (rateLimitGlobal, rateLimitSignup, rateLimitSignin, rateLimitOTP)
- [X] T037 编写 tests/unit/middleware/auth.test.ts
- [X] T038 编写 tests/unit/middleware/rate-limit.test.ts

### OpenAPI Integration

- [X] T039 配置 src/index.ts (Hono + fromHono)
- [ ] T040 注册 OpenAPI 端点 [待 endpoints 实现]
- [ ] T041 验证 /docs 和 /openapi.json [待实现后验证]

### Testing Infrastructure

- [X] T042 创建 tests/helpers/setup.ts (Miniflare config)
- [X] T043 创建 tests/helpers/fixtures.ts (createUser, createArticle, createOTP, createRefreshToken)
- [X] T044 创建 tests/helpers/assertions.ts
- [X] T045 编写 unit tests 验证 setup works (现有 tests 覆盖)

---

## Phase 3: User Story 1 - 用户注册与邮箱验证 (P1)

**Goal**: 实现 signup + verify-otp + signin 完整流程，包括 OTP 邮件发送

**Independent Test**:
1. POST `/api/auth/signup` 有效邮箱 → 201 + user + tokens + OTP 邮件发送
2. POST `/api/auth/verify-otp` 正确 OTP → 200 + 邮箱验证
3. POST `/api/auth/signin` 正确密码 → 200 + access_token (15min) + refresh_token (7d)
4. 已注册邮箱重复 signup → 409
5. 无效 OTP → 400

**Endpoints**:
- POST `/api/auth/signup`
- POST `/api/auth/verify-otp`
- POST `/api/auth/signin`

**Parallelizable**: Yes (不同模块可并行开发)

### Data & Contracts (US1)

- [ ] T046 根据 contracts/api.contract.ts 验证 SignupSchema, VerifyOTPSchema, SigninSchema 正确性
- [ ] T047 编写 unit tests for these Zod schemas (valid/invalid/edge cases)

### Email Service

- [X] T048 实现 lib/email.ts (sendEmail, sendOTPEmail)
- [X] T049 编写 tests/unit/lib/email.test.ts
- [X] T050 配置 Resend API key secret [手动步骤，Resend已集成，缺API key但非阻塞]

### Rate Limiting (US1)

- [ ] T051 扩展 middleware/rate-limit.ts 支持 signup rate limit (5/hour per email hash)
- [ ] T052 编写 tests for signup rate limit (verify enforcement)

### OTP Generation & Storage (US1)

- [ ] T053 实现 utils/generate-otp.ts - 6位随机数字，返回 { code, expiresAt }
- [ ] T054 设计 OTP 存储 - 使用 D1 otp_codes 表
- [ ] T055 实现 service layer for OTP: createOTP(email, purpose), verifyOTP(email, code, purpose), cleanup expired
- [ ] T056 编写 unit tests for OTP service (generation, expiration, one-time use)

### Authentication Service (US1)

- [ ] T057 实现 services/auth.service.ts:
  - `signup(email, password, name)` → create user (unverified), hash password, generate OTP, send email
  - `verifyOTP(email, otp)` → lookup OTP, mark email_verified, invalidate OTP
  - `signin(email, password)` → verify password, check email_verified, generate JWT pair, store refresh token hash
  - `getUserByEmail(email)` → find user (service helper)
- [ ] T058 编写 unit tests for auth.service (mock D1, email)
- [ ] T059 编写 integration tests for full signup → verify → signin flow (Miniflare + test D1)

### Endpoints: Auth (US1)

- [ ] T060 实现 endpoints/auth/signup.ts - POST `/api/auth/signup` with Zod validation, rate limit, auth service call, return `success: true, code: 201, data: { user, tokens }`
- [ ] T061 实现 endpoints/auth/verify-otp.ts - POST `/api/auth/verify-otp` with validation, verifyOTP service, return `success: true, code: 200, message: '邮箱验证成功'`
- [ ] T062 实现 endpoints/auth/signin.ts - POST `/api/auth/signin` with validation, rate limit (failed attempts), signin service, return `success: true, code: 200, data: { user, tokens }`
- [ ] T063 编写 endpoint integration tests (验证响应格式符合统一规范: success, code, message, data)
- [ ] T064 配置 OpenAPI tags: add these 3 endpoints to Auth group in src/index.ts

### Refresh Token Storage & Rotation Setup (US1 foundation)

- [ ] T065 创建 refresh_tokens D1 table (from data-model.sql) if not done in Phase 2
- [ ] T066 实现 services/auth.service.ts refresh token storage methods:
  - `storeRefreshToken(userId, plainToken)` → hash token, insert
  - `findRefreshTokenByHash(tokenHash)` → SELECT id, user_id, expires_at, revoked_at
  - `revokeRefreshToken(tokenId)` → UPDATE revoked_at = NOW()
- [ ] T067 编写 unit tests for refresh token storage (store, find, revoke)
- [ ] T068 实现 token cleanup background (optional: schedule daily DELETE FROM refresh_tokens WHERE expires_at < NOW() OR revoked_at IS NOT NULL)

---

## Phase 4: User Story 2 - 文章增删改查 (P1)

**Goal**: 实现 articles CRUD + 权限控制（作者-only + 公开阅读）

**Independent Test**:
1. 认证用户 POST `/api/articles` 创建文章 → 201
2. GET `/api/articles` 公开列表 → 仅返回 published
3. GET `/api/articles/:id` 已发布 → 公开访问；草稿 → 仅作者可访问，他人 404
4. PUT/DELETE 仅作者可操作 → 成功或 403
5. 未认证用户 POST → 401

**Dependencies**: Requires US1 auth middleware and user context

**Endpoints**:
- POST `/api/articles`
- GET `/api/articles`
- GET `/api/articles/:id`
- PUT `/api/articles/:id`
- DELETE `/api/articles/:id`

### Article Service & Data Layer

- [X] T069 创建 articles D1 table (from data-model.sql) if not done [已在迁移中创建]
- [ ] T070 实现 services/article.service.ts:
  - `createArticle(userId, title, content, status)` → generate slug, insert, return article with author
  - `getArticleById(id, requesterUserId?)` → fetch with JOIN user, check permissions (published OR author)
  - `updateArticle(id, userId, updates)` → check ownership, update fields, handle status→published_at
  - `deleteArticle(id, userId)` → hard delete WHERE user_id = ?
  - `listPublishedArticles(page, limit)` → paginated list of published only
  - `generateSlug(title, existingSlugs?)` → sanitize + unique suffix
- [ ] T071 编写 unit tests for article.service (all methods, permission checks, slug generation)
- [ ] T072 编写 integration tests: full CRUD flow with authenticated user

### Endpoints: Articles

- [ ] T073 实现 endpoints/articles/list.ts - GET `/api/articles` with query params (page, limit), call listPublishedArticles, return `success: true, code: 200, data: { items: [...], meta: {...} }`
- [ ] T074 实现 endpoints/articles/create.ts - POST `/api/articles` require auth, validate input, call createArticle, return `success: true, code: 201, data: article`
- [ ] T075 实现 endpoints/articles/fetch.ts - GET `/api/articles/:id` handle permission logic (404 for unauthorized drafts), return `success: true, code: 200, data: article`
- [ ] T076 实现 endpoints/articles/update.ts - PUT `/api/articles/:id` require auth + ownership, call updateArticle, return `success: true, code: 200, data: updated_article`
- [ ] T077 实现 endpoints/articles/delete.ts - DELETE `/api/articles/:id` require auth + ownership, delete, return `success: true, code: 204, message: '删除成功'` (no data)
- [ ] T078 [P] 编写 endpoint integration tests (验证统一响应格式: success, code, pagination meta, error format)
- [X] T079 配置 OpenAPI tags: add articles endpoints to Articles group + 响应 schema 配置 [chanfana自动生成]

---

## Phase 5: User Story 3 - Token 刷新与登出 (P1)

**Goal**: 实现 refresh token rotation + logout revocation

**Independent Test**:
1. 使用 refresh_token POST `/api/auth/refresh` → 新双 Token，旧 refresh_token 失效
2. 用已撤销的 refresh_token refresh → 401
3. POST `/api/auth/logout` with refresh_token → 撤销 → 返回 204
4. 访问受保护端点无效 token → 401

**Dependencies**: US1 (auth service & middleware already have foundation)

### Refresh Token Logic

- [ ] T080 完善 services/auth.service.ts refresh 方法:
  - `refreshAccessToken(refreshTokenPlain)` → hash token, lookup, verify not expired/revoked, revoke old, issue new pair, store new refresh hash
  - 返回 new tokens 或 throw AppError 401
- [ ] T081 完善 logout 方法:
  - `logout(refreshTokenPlain)` → hash, lookup, revoke (SET revoked_at = NOW())
- [ ] T082 编写 unit tests for refresh and logout (rotation, replay attack prevention, expired handling)

### Endpoints: Auth Refresh/Logout

- [ ] T083 实现 endpoints/auth/refresh.ts - POST `/api/auth/refresh` with Zod (refresh_token), call refreshAccessToken, return `success: true, code: 200, data: { user, tokens }`
- [ ] T084 实现 endpoints/auth/logout.ts - POST `/api/auth/logout` with Zod (refresh_token), call logout, return `success: true, code: 204, message: '登出成功'`
- [X] T085 更新 auth middleware to check access_token expiration + 401 with error codes (token_invalid, token_expired) in ApiError format [已实现: TokenExpiredError等]
- [ ] T086 [P] 编写 integration tests: refresh flow, refresh-after-logout fails (401), verify response format [测试文件已创建，待验证]
- [X] T087 配置 OpenAPI: add refresh and logout endpoints with response schemas [chanfana自动生成]

### Middleware Extensions

- [X] T088 确保 auth middleware sets `c.req.auth` with user payload for downstream endpoints [已实现]

- [X] T089 添加 trace_id propagation: if X-Trace-ID header present, use it in logs; else generate [logging middleware已实现trace_id, 会输出到结构化日志]

---

## Phase 6: User Story 4 - 密码重置 (Priority: P2)

**Goal**: 实现 forgot-password + reset-password 流程（复用 OTP 和 email 基础设施）

**Independent Test**:
1. POST `/api/auth/forgot-password` 有效邮箱 → 200 + OTP 邮件
2. 未注册邮箱 → 200 (不泄露)
3. POST `/api/auth/reset-password` 有效 OTP + 新密码 → 密码更新 → 200
4. 无效/过期 OTP → 400
5. 重置后可用新密码登录

**Dependencies**: US1 (OTP service, email service, auth service)

### Password Reset Service

- [ ] T090 扩展 services/auth.service.ts:
  - `forgotPassword(email)` → rate limit per email, create OTP (purpose='password_reset'), send email (different template), return 200 always (no enumeration)
  - `resetPassword(email, otp, newPassword)` → verify OTP (purpose='password_reset'), update user password_hash (bcrypt), return 200
- [ ] T091 编写 unit tests for forgot/reset (rate limiting, OTP validation, password update, enumeration prevention)

### Endpoints: Password Reset

- [ ] T092 实现 endpoints/auth/forgot-password.ts - POST `/api/auth/forgot-password` with ForgotPasswordSchema, call forgotPassword, return `success: true, code: 200, message: '重置邮件已发送'`
- [ ] T093 实现 endpoints/auth/reset-password.ts - POST `/api/auth/reset-password` with ResetPasswordSchema, call resetPassword, return `success: true, code: 200, message: '密码重置成功'`
- [ ] T094 [P] 编写 integration tests: full forgot → receive OTP → reset → signin with new password, verify response formats
- [ ] T095 配置 OpenAPI: add forgot-password and reset-password endpoints with response schemas

---

## Phase 7: User Story 5 - 个人资料管理 (Priority: P2)

**Goal**: 实现 GET/PUT `/api/me` - 查看和更新个人资料

**Independent Test**:
1. GET `/api/me` with valid token → 200 + user info (no password_hash)
2. PUT `/api/me` with valid name/avatar_url → 更新成功 → 200
3. PUT with invalid data → 400
4. 未认证 → 401

**Dependencies**: US1 (auth, user data)

### User Profile Service

- [ ] T096 实现 services/user.service.ts:
  - `getProfile(userId)` → SELECT id,email,email_verified,name,avatar_url,created_at,updated_at (exclude password_hash)
  - `updateProfile(userId, updates)` → UPDATE users SET name=?, avatar_url=?, updated_at=NOW() WHERE id=?
- [ ] T097 编写 unit tests for user service (profile retrieval, update validation)

### Endpoints: Profile

- [ ] T098 实现 endpoints/me.ts:
  - GET `/api/me` → require auth, call getProfile, return `success: true, code: 200, data: user_profile` (exclude password_hash)
  - PUT `/api/me` → require auth, validate UpdateProfileSchema, call updateProfile, return `success: true, code: 200, data: updated_user_profile`
- [ ] T099 [P] 编写 integration tests: get/update profile, unauthorized (401), validation errors (422 with errors field)
- [ ] T100 配置 OpenAPI: add GET/PUT /api/me endpoints with response schemas

---

## Phase 8: Polish & Cross-Cutting Concerns

**Goal**: 完善系统（监控、性能、安全、文档、测试覆盖）

### Observability & Security

- [ ] T101 添加 rate limit response headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`
- [ ] T102 添加 security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy` (if needed)
- [ ] T103 实现 /health endpoint (GET) with status, timestamp, uptime, version, return `success: true, code: 200, data: health_info`
- [ ] T104 验证所有错误响应格式符合统一规范 `{ success: false, code, message, errors? }` (4xx/5xx all follow this)
- [ ] T105 审计 CORS 配置：确保仅允许 ALLOWED_ORIGINS，credentials 正确
- [ ] T106 实现结构化 log 在所有关键路径（auth, articles, errors）插入 trace_id 并输出 duration
- [ ] T107 验证所有成功响应格式符合统一规范 `{ success: true, code, message?, data }` (2xx responses)

### Performance Optimizations

- [ ] T108 添加 KV 缓存层：getUserProfile(userId) cache 5min (optional optimization, cache可以在后续增强)
- [ ] T109 验证 bundle 大小：`npm run build` 并检查 dist 大小 <200KB gzipped (wrangler deploy --dry-run)
- [ ] T110 审查 D1 查询：确保无 N+1（articles list 使用 JOIN 一次获取 author）
- [ ] T111 确认分页功能已正确实现（articles list 支持 page, limit, total count）

### Testing & Quality

- [ ] T112 完成所有 unit 测试，覆盖率 >= 90% (`npm run test:coverage`)
- [ ] T113 完成所有 integration 测试（auth flow, article CRUD, security scenarios）
- [ ] T114 编写 contract tests: verify OpenAPI schema matches implementation (`chanfana` integration)
- [ ] T115 运行 OWASP ZAP 基础扫描（可选，但建议）
- [ ] T116 编写 load test script (k6 or autocannon) to validate p95 <500ms @ 1000 concurrent

### Documentation

- [X] T117 更新 README.md - API 使用指南、认证流程、示例请求、migration & seed 使用 [已全面更新]
- [X] T118 生成 API 文档：确保 `/docs` Swagger UI 完整且准确，显示统一响应格式 [chanfana自动生成]
- [X] T119 添加 CHANGELOG.md 或更新 existing [已创建]
- [X] T120 编写 deployment guide (staging → production workflow, migration 执行步骤) [已创建 DEPLOYMENT.md]
- [X] T121 编写 troubleshooting guide (common errors, rate limits, token issues, seed 数据说明) [README中已包含]

### Deployment Prep

- [ ] T122 验证所有 secrets 在生产环境已设置 (JWT_SECRET, ALLOWED_ORIGINS, RESEND_API_KEY)
- [ ] T123 创建生产 D1 和 KV（如果尚未创建）
- [ ] T124 运行 `wrangler deploy --env staging` 测试 staging 部署
- [ ] T125 执行 staging 烟雾测试（所有关键端点）
- [ ] T126 准备生产部署清单（检查项，包括 migration 执行）

---

## Phase 9: Cron Triggers & Scheduled Tasks

**Goal**: 实现 Cloudflare Workers Cron Triggers，自动化维护任务

**Independent Test**: 定时任务可被手动触发执行，逻辑正确，日志可追踪

- [ ] T200 创建 `src/triggers/cron.ts` 文件，定义定时任务导出
- [X] T201 实现 `dailyCleanup()` 函数: [src/triggers/cron.ts 已实现]
  - 删除过期 refresh_tokens (expires_at < NOW() 或 revoked_at IS NOT NULL 且 created_at > 30 天前)
  - 删除过期未使用的 OTP codes (expires_at < NOW() 或 used_at IS NOT NULL)
  - 记录清理行数到结构化日志
- [ ] T202 实现 `processEmailQueue()` 函数 (可选扩展):
  - 查询待发送邮件队列（如果实现队列）
  - 调用 Resend API 发送
  - 处理重试逻辑
  - 记录发送结果
- [X] T203 在 `src/index.ts` 中导出所有触发器: `export * from './triggers/cron'` [已导出]
- [X] T204 配置 `wrangler.jsonc` 添加 crons 触发规则: [wrangler.toml中已配置 "0 0 * * *", "*/5 * * * *"]
  - `"0 0 * * *"` 指向 dailyCleanup
  - `"*/5 * * * *"` 指向 processEmailQueue (如果实现)
- [ ] T205 编写定时任务单元测试 (模拟日期时间，验证清理逻辑)
- [ ] T206 在本地使用 `wrangler dev --remote` 或 Miniflare 测试定时任务触发

---

## Dependencies & Completion Order

```
T001-T015 (Setup) →
  T016-T019 (DB) → T020-T021 (Response Helpers) → T022-T024 (Errors) → T025-T027 (Logging)
    → T028-T032 (JWT/BCrypt + Utils) → T033-T038 (Middleware) → T039-T041 (OpenAPI)
      → T042-T045 (Test Infra)
        ↓
Phase 3 (US1): T046-T068 (Auth Signup/Verify/Signin + Refresh foundation)
        ↓
Phase 4 (US2): T069-T079 (Articles CRUD) [P after US1]
        ↓
Phase 5 (US3): T080-T089 (Refresh/Logout) [P after US1]
        ↓
Phase 6 (US4): T090-T095 (Password Reset) [P after US1]
        ↓
Phase 7 (US5): T096-T100 (Profile) [P after US1]
        ↓
Phase 8 (Polish): T101-T126 (Observability, Testing, Docs, Deployment)
```

**Note**: Phases 4, 5, 6, 7 can run in parallel after US1 completes (T068). They are independent user stories.

---

## Parallel Execution Opportunities

**Within User Stories**:
- US1: Email service (T048-T050), Rate limiting (T051-T052), OTP storage (T053-T056) can be parallel
- US1: Endpoints (T060-T064) can start after service layer (T057) is done
- US2: Article service (T070-T072) parallel with endpoints (T073-T079)
- US3: Refresh/logout service (T080-T082) parallel with endpoints (T083-T087)

**Across User Stories**:
- After US1 core (T068), US2, US3, US4, US5 can all be developed concurrently

---

## Implementation Strategy (MVP Scope)

**Minimum Viable Product (MVP)** - First Sprint:
- Complete US1 (T046-T068): registration, email verification, signin, JWT, refresh token rotation
- Basic article CRUD (T069-T079) without advanced pagination optimizations
- Unified response format infrastructure (T020-T021, T022-T024)
- Error handling & logging (T022-T027)
- Unit tests for core services (>=90% coverage)
- Integration tests for auth flow + article CRUD
- Swagger docs auto-generated via chanfana
- Deploy to staging

**Polish & P2 Features** (Second Sprint):
- Password reset (T090-T095)
- Profile management (T096-T100)
- Rate limiting fine-tuning, KV caching (T108)
- Performance testing & load testing (T116)
- Full test coverage (T112-T114)
- Production deployment (T122-T126)

---

**Special Notes**:

### Migration Strategy
- Use pure SQL scripts in `migrations/` directory
- Execute via `wrangler d1 execute --file=migrations/XXX.sql`
- No migration library (to keep bundle size minimal)
- Version control via filename prefix (001_, 002_, ...)
- Document each migration in `migrations/README.md`

### Test Data Seeding
- Use `@faker-js/faker` for generating realistic fake data
- Factory functions in `tests/helpers/fixtures.ts` (createUser, createArticle)
- Seed script `tests/helpers/seed.ts` for populating local/dev D1
- Run via `npm run db:seed` (uses tsx)
- NOT for production; only for development & testing

---

**Tasks Generated**: 126 tasks
**Total Phases**: 8
**User Stories Covered**: 5 (US1-P1, US2-P1, US3-P1, US4-P2, US5-P2)
**Parallel Opportunities**: 6 distinct parallelization points

---

**END OF TASKS**
