# Implementation Plan: 完整认证系统 + 文章管理 REST API

**Branch**: `001-auth-articles-api` | **Date**: 2025-06-20 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-auth-articles-api/spec.md`

---

## Summary

本项目构建一个生产级 Cloudflare Workers REST API，提供完整的 JWT 认证系统（注册、登录、OTP 验证、Token 刷新、登出、密码重置、个人资料管理）和简单的文章增删改查（CRUD）功能。

**技术方案**:
- 运行时: Cloudflare Workers (>= v4.75)
- Web 框架: Hono v4.x（轻量、高性能）
- API 规范: OpenAPI 3.1（自动生成，通过 chanfana）
- 数据验证: Zod v3.24+（严格 schema 验证）
- 数据库: D1 (SQLite，关系型 schema)
- 认证: JWT (HS256) via `jose` 库，双 Token 机制（access 15分钟 + refresh 7天），Refresh Token 旋转（one-time use）
- 密码哈希: bcryptjs（纯 JS 实现，cost=11）
- 邮件服务: Resend API（OTP 发送）
- 速率限制: Cloudflare KV（分布式令牌桶）
- CLI 工具: Commander.js（命令行接口，用于 migrate、seed、用户管理、邮件发送等）
- 测试: Vitest + Miniflare（Worker 环境模拟）
- 类型系统: TypeScript strict mode

**核心设计原则**（来自 Constitution）:
- Test-First Development: 所有功能必须 TDD，100% 单元测试 + 集成测试
- API Contract Stability: OpenAPI 驱动，向后兼容，v1 开始
- Security-by-Design: 多层防护（JWT 验证、速率限制、参数化查询、bcrypt 哈希、CORS 白名单）
- Observability: 结构化 JSON 日志（trace_id, user_id, endpoint, duration_ms）
- Simplicity & Performance: 严格控制 bundle 大小 (<200KB)，单请求最多 5 次 D1 查询，高频数据 KV 缓存

---

## Technical Context

- **CLI Tool**:
  - 框架: `commander` (^12.0.0) - 构建命令行界面
  - 主入口: `scripts/cli.ts`
  - 命令:
    - `migrate`: 数据库迁移（up/down/to）
    - `seed`: 加载测试数据
    - `user:create`: 创建用户（管理用途）
    - `sendopt`: 发送 OTP 邮件（基于 Resend）
  - 执行方式: `pnpm cli <command> [args]`

- **Cron Triggers 方案**:
  - 配置: 在 `wrangler.jsonc` 的 `triggers.crons` 字段定义定时规则
  - 实现位置: `src/triggers/cron.ts`（导出多个定时函数）
  - 定时任务:
    - `0 0 * * *` - 每日 0 点清理过期数据（refresh_tokens, otp_codes）
    - `*/5 * * * *` - 每 5 分钟处理邮件队列（重试失败发送）
  - 注册: 在 `src/index.ts` 中 `export * from './triggers/cron'`
  - 执行环境: Cloudflare Workers 内部调度，无需外部 cron 服务

- **Language/Version**: TypeScript 5.x (strict mode)
- **Primary Dependencies**:
  - `hono` (^4.6.20) - Web 框架
  - `chanfana` (^2.6.3) - OpenAPI 集成
  - `zod` (^3.24.1) - 验证
  - `jose` (^5.9.0) - JWT
  - `bcryptjs` (^2.4.3) - 密码哈希
  - `wrangler` (^4.75.0) - Workers CLI
  - `vitest` + `miniflare` - 测试
  - `@faker-js/faker` (^2.4.1) - 测试数据生成
  - `tsx` (^4.19.0) - 运行 TypeScript 脚本（seed, migrate）
- **Storage**:
  - **D1**: 存储 users, articles, refresh_tokens, otp_codes 表
  - **KV**: 分布式速率限制缓存（rate_limit_kv 命名空间）
- **Testing**: Vitest + Miniflare（模拟 Workers + D1 环境）
- **Database Migrations**: 纯 SQL 脚本（`wrangler d1 execute`）+ 版本化文件管理（`migrations/*.sql`）
- **Test Data Seeding**: 自定义 factory + @faker-js/faker（`tests/helpers/fixtures.ts` + `seed.ts`）
- **Target Platform**: Cloudflare Workers（global edge runtime）
- **Project Type**: REST API Web Service（无前端，纯后端）
- **Performance Goals**:
  - p95 响应时间: 简单查询 <200ms，复杂查询 <500ms
  - 冷启动时间 <50ms（bundle <200KB gzipped）
  - 单请求最多 5 次 D1 查询
- **Constraints**:
  - Workers 资源限制: 10ms CPU-time, 128MB memory, 50ms wall-time (subrequest timeout)
  - 无 Node.js 原生模块（fs, net 等不可用）
  - 无同步 I/O（必须 async/await）
- **Scale/Scope**:
  - 目标: 支持 10k 活跃用户
  - API 端点: 13 个（7 个 auth + 3 个 articles + 3 个 me/profile）
  - 数据库表: 4 个（users, articles, refresh_tokens, otp_codes）

---

## Constitution Check

*GATE: PASS*

✅ **Test-First Development**: 通过（所有功能需 TDD，单元+集成测试 >=90% 覆盖）

✅ **API Contract Stability**: 通过（OpenAPI 3.1 自动生成，Moving parts: schema 与代码同步，breaking changes 需 major version；当前 v1）

✅ **Security-by-Design**: 通过（实现清单：JWT 验证、速率限制 KV、Zod 验证、Wrangler secrets、CORS 白名单、参数化查询、bcrypt 哈希）

✅ **Observability**: 通过（structured logging 通过 helper 实现，trace_id 从请求头传递，error logs 包含 stack）

✅ **Simplicity & Performance**: 通过（设计符合约束：async/await、tree-shake Hono、D1 查询 <=5、KV 缓存；bundle 目标 <200KB）

---

## Project Structure

### 文档结构 (specs/001-auth-articles-api/)

```text
specs/001-auth-articles-api/
├── spec.md              # 功能需求（已生成）
├── plan.md              # 本文件（实施计划）
├── research.md          # 技术研究决策（已生成）
├── data-model.md        # 数据模型设计（已生成）
├── quickstart.md        # 开发快速入门（已生成）
├── contracts/
│   └── api.contract.ts  # API contract + Zod schemas（已生成）
└── tasks.md             # 待生成（由 /speckit.tasks 创建）
```

### 代码结构 (root/)

```text
src/
├── index.ts                     # Hono app + OpenAPI 注册
├── middleware/
│   ├── auth.ts                 # JWT 验证中间件
│   ├── rate-limit.ts           # KV-based 速率限制
│   ├── error-handler.ts        # 统一错误处理
│   ├── cors.ts                 # CORS 配置
│   ├── logging.ts              # 结构化日志
│   └── validation.ts           # Zod 验证包装器
├── lib/
│   ├── db.ts                   # D1 数据库连接 + 辅助函数
│   ├── jwt.ts                  # JWT 签出/验证/刷新逻辑
│   ├── bcrypt.ts               # bcryptjs 包装 + cost factor
│   ├── email.ts                # Resend 邮件客户端
│   ├── rate-limiter.ts         # KV 令牌桶实现
│   ├── logger.ts               # 结构化日志 helper
│   └── errors.ts               # AppError 类定义
├── services/
│   ├── auth.service.ts         # 认证业务逻辑（signup, signin, verify, refresh...）
│   ├── user.service.ts         # 用户资料逻辑
│   └── article.service.ts      # 文章 CRUD 逻辑
├── endpoints/
│   ├── auth/
│   │   ├── signup.ts
│   │   ├── verify-otp.ts
│   │   ├── signin.ts
│   │   ├── refresh.ts
│   │   ├── logout.ts
│   │   ├── forgot-password.ts
│   │   └── reset-password.ts
│   ├── me.ts                   # GET /api/me, PUT /api/me
│   └── articles/
│       ├── list.ts             # GET /api/articles (public list)
│       ├── create.ts           # POST /api/articles
│       ├── fetch.ts            # GET /api/articles/:id
│       ├── update.ts           # PUT /api/articles/:id
│       └── delete.ts           # DELETE /api/articles/:id
└── utils/
    ├── slugify.ts              # 标题转 slug
    ├── generate-otp.ts         # 6位随机码
    ├── generate-token.ts       # JWT + 刷新令牌生成
    └── extract-user.ts         # 从 JWT 提取 user_id

tests/
├── unit/
│   ├── lib/                    # lib/* 单元测试
│   ├── services/               # services/* 单元测试
│   ├── middleware/             # middleware 单元测试
│   └── utils/                  # utils 单元测试
├── integration/
│   ├── auth-flow.test.ts       # 端到端认证流程
│   ├── article-crud.test.ts    # 文章完整 CRUD
│   ├── security.test.ts        # 速率限制、暴力破解、OTP 重放
│   └── contract.test.ts        # OpenAPI 合约验证
└── helpers/
    ├── setup.ts                # Miniflare + D1 测试数据库
    ├── fixtures.ts             # 测试数据工厂
    └── assertions.ts           # 自定义断言助手
```

**Structure Decision**: 采用模块化分层架构（middleware → lib → services → endpoints），清晰分离关注点。测试按 unit/integration 分层，覆盖所有 contract 边界。

---

## Complexity Tracking

✅ **No constitution violations requiring justification.** All design choices align with core principles (Test-First, Security, Observability, Simplicity, Contract Stability).

**Note**: The architecture includes multiple directories but each has single responsibility:
- `middleware/`: Cross-cutting concerns (auth, rate limiting, logging, errors)
- `lib/`: Low-level utilities (DB, JWT, bcrypt, email, KV)
- `services/`: Business logic (testable without Hono context)
- `endpoints/`: Hono route handlers (thin glue layer)
- `utils/`: Small pure functions

This is minimal for production-grade API (security + observability + testability). No simpler alternative maintains constitution compliance.

---

## Phase 0: Research & Decisions

**Status**: ✅ Complete (see `research.md`)

**Key Decisions**:
1. ✅ JWT library: `jose` (pure WebCrypto, small bundle)
2. ✅ Password hashing: `bcryptjs` (pure JS, cost=11)
3. ✅ OTP email: Resend API (simple, generous free tier)
4. ✅ Rate limiting: Cloudflare KV (distributed, TTL support)
5. ✅ Refresh token storage: D1 table with bcrypt hash (rotation pattern)
6. ✅ D1 schema: Normalized relational with indexes (see data-model.md)
7. ✅ CORS: Global middleware with ALLOWED_ORIGINS env var
8. ✅ Structured logging: JSON helper with trace_id propagation
9. ✅ Error handling: AppError class + global handler

---

## Phase 1: Data Model & Contracts

**Status**: ✅ Complete

**Deliverables**:
- ✅ `data-model.md`: Full entity definitions, relationships, indexes, SQL migrations
- ✅ `contracts/api.contract.ts`: TypeScript interfaces + Zod schemas + Unified Response types (ApiSuccess<T>, ApiError, PaginatedResponse<T>)
- ✅ `quickstart.md`: Developer onboarding guide (setup, secrets, D1/KV creation, testing, **migration & seed data usage**)
- ✅ **Unified Response Format Defined**: Success responses wrap data in `{ success, code, message, data }`; Errors in `{ success, code, message, errors? }`; Pagination includes `{ items, meta }`
- ✅ **Migration Strategy**: Pure SQL scripts executed via `wrangler d1 execute`, versioned by filename (`migrations/001_*.sql`)
- ✅ **Test Data Factory**: `tests/helpers/fixtures.ts` using `@faker-js/faker` for user/article generation
- ✅ **Seed Script**: `tests/helpers/seed.ts` for populating local/dev D1 with fake data

**Entity Coverage**:
- User (with email verification, profile fields)
- Article (with status transitions, slug generation)
- RefreshToken (hash storage, rotation, cleanup)
- OTPCode (purpose enum, one-time use)
- RateLimit (KV-based distributed throttling)

**API Contracts** (13 endpoints):
```
Auth:         POST   /api/auth/signup
              POST   /api/auth/verify-otp
              POST   /api/auth/signin
              POST   /api/auth/refresh
              POST   /api/auth/logout
              POST   /api/auth/forgot-password
              POST   /api/auth/reset-password

Profile:      GET    /api/me
              PUT    /api/me

Articles:     POST   /api/articles
              GET    /api/articles
              GET    /api/articles/:id
              PUT    /api/articles/:id
              DELETE /api/articles/:id

System:       GET    /health
              GET    /openapi.json  (auto)
              GET    /docs           (auto)
```

---

## Phase 2: Implementation Tasks

**Status**: Pending (generated by `/speckit.tasks`)

**Expected Task Categories**:
- [security] JWT middleware implementation
- [security] Rate limiting KV integration
- [security] OTP email flow with Resend
- [db] D1 schema migrations
- [db] Type-safe query wrappers
- [test] Unit tests for all lib/ services (vitest)
- [test] Integration tests for auth + article flows (miniflare)
- [observability] Logging middleware + trace_id propagation
- [contract] OpenAPI validation integration (chanfana)
- [deployment] Wrangler config + secrets setup
- [docs] README + API documentation

---

## Post-Design Constitution Re-Check

✅ **PASS**: All constitution gates satisfied.
- ✅ Test-first: 测试计划已规划（vitest，90%+ 覆盖，unit + integration）
- ✅ Security: 完整安全控制清单（bcrypt, JWT rotation, rate limiting, CORS, SQL params, secrets）
- ✅ Observability: 日志规范已定义（JSON + trace_id + duration）
- ✅ Performance: 查询限制、缓存策略、bundle 目标已明确
- ✅ Contract Stability: OpenAPI v3.1 + semantic versioning 已承诺

**No violations unresolved.**

---

## Next Steps

1. ✅ Run `/speckit.tasks` to generate tasks.md (detailed task breakdown)
2. ⏭ Execute tasks via `/speckit.implement` (TDD mode)
3. ⏭ Run `/speckit.analyze` before release to verify spec/plan/tasks alignment
4. ⏭ Merge to main → staging auto-deploy → manual production deployment

---

**Plan Version**: 1.0.0 | **Generated**: 2025-06-20
