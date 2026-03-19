# Worker Auth & Articles API

生产级 Cloudflare Workers REST API，提供完整的 JWT 认证系统（注册、登录、邮箱验证、Token 刷新、登出、密码重置、个人资料管理）和简单的文章增删改查（CRUD）功能。

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-orange)](https://workers.dev)
[![Hono](https://img.shields.io/badge/Hono-%E2%89%A54.0-blue)](https://hono.dev)
[![OpenAPI 3.1](https://img.shields.io/badge/OpenAPI-3.1-green)](https://openapis.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://typescriptlang.org)

---

## 📋 目录

1. [功能特性](#-功能特性)
2. [技术栈](#-技术栈)
3. [快速开始](#-快速开始)
4. [API 文档](#-api-文档)
5. [认证流程](#-认证流程)
6. [数据库 Schema](#-数据库-schema)
7. [CLI 工具](#-cli-工具)
8. [测试](#-测试)
9. [部署](#-部署)
10. [配置与安全](#-配置与安全)
11. [故障排查](#-故障排查)

---

## ✨ 功能特性

- ✅ **完整认证系统**
  - 用户注册（邮箱 + 密码）
  - OTP 邮箱验证（6位验证码）
  - 用户登录（JWT 双 Token）
  - Access Token (15分钟) + Refresh Token (7天，单次使用)
  - Token 刷新（自动轮转）
  - 登出（撤销 refresh token）
  - 忘记密码 + 密码重置（通过 OTP）
  - 查看/更新个人资料

- ✅ **文章管理**
  - 创建文章（支持草稿/发布）
  - 获取文章列表（仅公开已发布）
  - 获取单篇文章（作者可查看草稿）
  - 更新文章（仅作者）
  - 删除文章（仅作者）
  - 自动 Slug 生成

- ✅ **安全与监控**
  - 速率限制（全局、注册、登录、OTP）
  - 统一错误响应格式
  - 安全 HTTP Headers (CSP, X-Frame-Options 等)
  - 结构化日志（trace_id, duration_ms）
  - CORS 白名单配置

- ✅ **开发者友好**
  - OpenAPI 3.1 自动生成 (`/docs` Swagger UI)
  - 统一响应格式 `{ success, code, message, data }`
  - Zod 请求验证
  - 完整单元测试 + 集成测试示例
  - CLI 工具（数据库迁移、种子数据、用户管理）

---

## 🛠️ 技术栈

| 组件 | 技术选型 | 版本 |
|------|----------|------|
| 运行时 | Cloudflare Workers | >= v4.75 |
| Web 框架 | Hono | ^4.12 |
| API 规范 | OpenAPI 3.1 (chanfana) | ^3.3 |
| 数据验证 | Zod | ^4.3 |
| 数据库 | D1 (SQLite) | - |
| 认证 | JWT (HS256) via jose | ^6.2 |
| 密码哈希 | bcryptjs | ^3.0 |
| 邮件服务 | Resend API | ^6.9 |
| 速率限制 | Cloudflare KV | - |
| CLI 框架 | Commander | ^14.0 |
| 测试框架 | Vitest + Miniflare | ^4.x |
| 类型系统 | TypeScript strict mode | ^5.x |
| 构建工具 | wrangler | ^4.75 |

---

## 🚀 快速开始

### 前置条件

- [Node.js](https://nodejs.org/) >= 18.x (推荐 20+)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) >= 4.75.0
- Cloudflare 账户（免费注册：https://workers.dev）
- Git

### 1. 克隆与安装

```bash
git clone <your-repo-url>
cd worker-api
git checkout 001-auth-articles-api

# 安装依赖
pnpm install  # 或 npm install
```

### 2. Wrangler 登录

```bash
wrangler login
# 浏览器会弹出，登录你的 Cloudflare 账户
```

### 3. 创建 D1 数据库

```bash
wrangler d1 create worker-auth-db
```

输出会包含 `database_id`，复制它并填入 `wrangler.toml`:

```toml
[[d1_databases]]
binding = "AUTH_DB"
database_name = "worker-auth-db"
database_id = "你的-database-id"
```

### 4. 创建 KV 命名空间（用于速率限制）

```bash
wrangler kv namespace create rate_limit_kv
```

将 `id` 和 `preview_id` 填入 `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "RATE_LIMIT_KV"
id = "你的-kv-id"
preview_id = "你的-kv-id"
```

### 5. 生成并设置 Secrets

```bash
# 生成 JWT secret (32字节随机字符串)
openssl rand -base64 32

# 设置到 Wrangler secret (推荐)
wrangler secret put JWT_SECRET --env development
# 粘贴上面生成的字符串

# 设置允许的 CORS 来源
wrangler secret put ALLOWED_ORIGINS --env development
# 值: http://localhost:8787,http://localhost:3000

# (可选) 设置 Resend API Key 用于邮件功能
wrangler secret put RESEND_API_KEY --env development
```

### 6. 初始化数据库 Schema

```bash
npm run migrate:dev
```

这将执行 `migrations/001_initial.sql`，创建所有数据表。

### 7. 填充测试数据（可选）

```bash
npm run db:seed
```

这会使用 `@faker-js/faker` 生成 20 个测试用户及其文章。

### 8. 启动开发服务器

```bash
npm run dev
# 或
wrangler dev
```

API 现在运行在 `http://localhost:8787`

---

## 📚 API 文档

### 自动生成的文档

- **Swagger UI**: http://localhost:8787/docs
- **OpenAPI JSON**: http://localhost:8787/openapi.json

### Base URL

```
http://localhost:8787/api
```

---

## 🔐 认证流程

### 完整流程示例

```bash
# 1. 注册
curl -X POST http://localhost:8787/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "Str0ng!Pass123",
    "name": "John Doe"
  }'

# 响应 (201):
# {
#   "success": true,
#   "code": 201,
#   "message": "Account created successfully",
#   "data": {
#     "user": { "id": "...", "email": "...", "email_verified": false, ... },
#     "tokens": {
#       "access_token": "eyJ...",
#       "refresh_token": "eyJ...",
#       "expires_in": 900
#     }
#   }
# }

# 2. 验证邮箱 (检查收件箱获取6位OTP，或查看本地日志)
curl -X POST http://localhost:8787/api/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "otp": "123456"
  }'

# 3. 登录
curl -X POST http://localhost:8787/api/auth/signin \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "Str0ng!Pass123"
  }'

# 4. 使用 Access Token 访问受保护端点
ACCESS_TOKEN="eyJ..."
curl http://localhost:8787/api/me \
  -H "Authorization: Bearer $ACCESS_TOKEN"

# 5. 刷新 Token (当 access_token 过期)
REFRESH_TOKEN="eyJ..."
curl -X POST http://localhost:8787/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refresh_token": "'$REFRESH_TOKEN'"}'

# 6. 登出
curl -X POST http://localhost:8787/api/auth/logout \
  -H "Content-Type: application/json" \
  -d '{"refresh_token": "'$REFRESH_TOKEN'"}'
```

---

## 📝 文章 API

### 创建文章

```bash
curl -X POST http://localhost:8787/api/articles \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "My Article",
    "content": "Article content here...",
    "status": "published"  // 或 "draft"
  }'
```

### 获取文章列表（公开）

```bash
curl "http://localhost:8787/api/articles?page=1&limit=10"
```

响应：

```json
{
  "success": true,
  "code": 200,
  "message": "",
  "data": {
    "items": [
      {
        "id": "...",
        "title": "...",
        "slug": "...",
        "excerpt": "...",
        "published_at": "...",
        "author_name": "..."
      }
    ],
    "meta": {
      "current_page": 1,
      "per_page": 10,
      "total": 50,
      "total_pages": 5,
      "has_more": true
    }
  }
}
```

### 获取单篇文章

```bash
curl http://localhost:8787/api/articles/{article-id} \
  -H "Authorization: Bearer $ACCESS_TOKEN"  # 可选：对于草稿必须提供
```

### 更新文章

```bash
curl -X PUT http://localhost:8787/api/articles/{article-id} \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Updated Title",
    "content": "Updated content",
    "status": "published"
  }'
```

### 删除文章

```bash
curl -X DELETE http://localhost:8787/api/articles/{article-id} \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

---

## 🗄️ 数据库 Schema

### 数据表

| 表名 | 说明 |
|------|------|
| `users` | 用户信息（邮箱、密码哈希、姓名等） |
| `articles` | 文章（标题、内容、状态、Slug） |
| `refresh_tokens` | 刷新令牌（哈希存储、轮转） |
| `otp_codes` | 一次性密码（邮箱验证、密码重置） |

### 索引

- `users.email` (UNIQUE)
- `articles.user_id`, `articles.status`, `articles.published_at`
- `refresh_tokens.user_id`, `refresh_tokens.expires_at`
- `otp_codes.email`, `otp_codes.expires_at`

---

## 🛠️ CLI 工具

项目提供统一的 CLI 工具，简化开发任务。

### 常用命令

```bash
# 查看帮助
pnpm cli --help

# 数据库迁移
pnpm cli migrate:list          # 列出所有迁移文件
pnpm cli migrate:up           # 执行所有未应用迁移
pnpm cli migrate:down         # 回滚上一次迁移
pnpm cli migrate:to <version> # 迁移到指定版本

# 种子数据
pnpm cli seed                 # 加载测试数据
pnpm cli seed:reset           # 清空并重新 seed

# 用户管理
pnpm cli user:create --email user@example.com --password "Secret123!" --name "John"
# 或交互式创建
pnpm cli user:create --interactive

# 发送 OTP 邮件
pnpm cli sendopt --to user@example.com --type email_verify
pnpm cli sendopt --to user@example.com --type password_reset
```

---

## 🧪 测试

```bash
# 运行所有单元测试
npm test

# 监听模式（开发）
npm run test:watch

# 覆盖率报告
npm run test:coverage

# 运行集成测试（需要本地 D1）
npm test -- tests/integration/
```

---

## 🚢 部署

### 1. 创建生产环境资源

```bash
# 创建生产 D1 和 KV
wrangler d1 create worker-auth-db --env production
wrangler kv namespace create rate_limit_kv --env production
```

更新 `wrangler.toml` 中的 `database_id` 和 `kv.id`。

### 2. 设置 Production Secrets

```bash
wrangler secret put JWT_SECRET --env production
wrangler secret put ALLOWED_ORIGINS --env production  # 生产域名
wrangler secret put RESEND_API_KEY --env production   # 如使用邮件
```

### 3. 执行迁移

```bash
npm run migrate -- --remote --env production
```

### 4. 部署

```bash
# 部署到 Preview 环境
wrangler deploy --env staging

# 测试 staging 环境后，部署到生产
wrangler deploy --env production
```

---

## ⚙️ 配置与安全

### 环境变量与 Secrets

| 变量名 | 类型 | 必需 | 说明 |
|--------|------|------|------|
| `JWT_SECRET` | Secret | ✅ | 32 字节随机字符串，用于 JWT 签名 |
| `ALLOWED_ORIGINS` | Variable | ✅ | 允许的 CORS 来源（逗号分隔） |
| `RESEND_API_KEY` | Secret | ❌ | Resend API key（用于邮件） |

### 速率限制策略

| Scope | Key Pattern | Window | Limit |
|-------|-------------|--------|-------|
| Global | `rl:ip:{ip}` | 60s | 100 req/min |
| Signin | `rl:ip:{ip}` | 15min | 5 次失败 |
| Signup | `rl:email:{hash}` | 1h | 5 次尝试 |
| OTP | `rl:otp:{emailHash}` | 1h | 5 次代码 |

### 安全 Headers

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: geolocation=(), microphone=(), camera=()`
- `Content-Security-Policy: default-src 'self'`

---

## 🐛 故障排查

### Q: Local D1 数据库文件在哪里？
A: Miniflare 4 默认使用本地持久化目录 `./.wrangler/state/d1/`。首次运行自动创建。

### Q: 如何重置本地数据库？
A:
```bash
rm -rf .wrangler/state/
wrangler dev  # 重新初始化
```

### Q: Secrets 未在本地生效？
A: 确保 `.dev.vars` 存在且格式正确（每行 `KEY=VALUE`，无引号）。然后重启 `wrangler dev`。

### Q: CORS 错误？
A: 检查 `ALLOWED_ORIGINS` 环境变量是否包含请求来源（如 `http://localhost:8787`）。

### Q: 邮件未发送？
A: 本地开发时，Resend 会捕获邮件到测试收件箱（resend.com/dashboard）。确保 `RESEND_API_KEY` 已设置且有效。

### Q: Vitest 启动错误 "Package subpath './module-runner' not defined"？
A: 这是 Vite/Vitest 版本兼容性问题。尝试删除 `node_modules` 和 `pnpm-lock.yaml` 后重新安装，或使用 `npm install`。

---

## 📁 项目结构

```
src/
├── index.ts                  # Hono app + OpenAPI 配置
├── contracts/
│   └── api.contract.ts       # TypeScript 接口 + Zod schemas
├── endpoints/
│   ├── auth/                 # 认证端点 (7个)
│   ├── articles/             # 文章端点 (5个)
│   ├── me.ts                 # 个人资料 (2个方法)
│   └── health.ts             # 健康检查
├── lib/
│   ├── db.ts                 # D1 连接
│   ├── jwt.ts                # JWT 签名/验证
│   ├── bcrypt.ts             # 密码哈希
│   ├── email.ts              # Resend 邮件
│   ├── logger.ts             # 结构化日志
│   ├── errors.ts             # 错误类
│   └── response.ts           # 响应助手
├── middleware/
│   ├── auth.ts               # JWT 验证
│   ├── rate-limit.ts         # KV 速率限制
│   ├── error-handler.ts      # 全局错误处理
│   ├── cors.ts               # CORS
│   ├── logging.ts            # 请求日志
│   └── security.ts           # 安全 Headers
├── services/
│   ├── auth.service.ts       # 认证业务逻辑
│   ├── user.service.ts       # 用户资料逻辑
│   └── article.service.ts    # 文章 CRUD 逻辑
├── triggers/
│   └── cron.ts               # 定时任务 (daily cleanup)
├── utils/
│   ├── generate-otp.ts       # OTP 生成
│   ├── generate-token.ts     # 安全 Token 生成
│   └── extract-user.ts       # 提取用户信息
└── worker-configuration.d.ts # Cloudflare 类型定义

tests/
├── unit/                      # 单元测试
├── integration/               # 集成测试
└── helpers/                   # 测试助手 (fixtures, setup)

migrations/
└── 001_initial.sql            # 初始数据库 schema

scripts/
├── cli.ts                     # Commander CLI 入口
└── commands/                  # CLI 子命令
```

---

## 📄 License

MIT

---

## 🤝 Contributing

1. Fork this repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a Pull Request

---

**Built with ❤️ on Cloudflare Workers**
