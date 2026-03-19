# Quickstart Guide: 开发环境搭建

**项目**: Worker Auth API (JWT + Articles)
**分支**: 001-auth-articles-api
**技术栈**: Cloudflare Workers + Hono + D1 + Zod

---

## 1. 前提条件

确保你已经安装：

- [Node.js](https://nodejs.org/) >= 18.x (推荐 20+)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) >= 4.75.0
  ```bash
  npm install -g wrangler
  wrangler --version  # 验证
  ```
- Cloudflare 账户（注册免费：https://workers.dev）
- Git

---

## 2. 克隆与安装

```bash
# 克隆仓库（如果还没有）
git clone <your-repo-url>
cd worker-api

# 切换到 feature branch
git checkout 001-auth-articles-api

# 安装依赖（假设已存在 package.json）
npm install
```

**预期依赖** (package.json)：
```json
{
  "dependencies": {
    "hono": "^4.6.20",
    "chanfana": "^2.6.3",
    "zod": "^3.24.1",
    "jose": "^5.9.0",
    "bcryptjs": "^2.4.3"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "^4.20260317.1",
    "wrangler": "^4.75.0",
    "vitest": "^1.0.0",
    "@types/bcryptjs": "^2.4.6",
    "miniflare": "^4.20260317.0",
    "@faker-js/faker": "^2.4.1",
    "tsx": "^4.19.0"
  }
}
```

如果缺少依赖，请运行：
```bash
npm install hono chanfana zod jose bcryptjs --save
npm install -D wrangler @cloudflare/workers-types vitest miniflare @types/bcryptjs @faker-js/faker tsx --save-dev
```

如果缺少依赖，请运行：
```bash
npm install hono chanfana zod jose bcryptjs --save
npm install -D wrangler @cloudflare/workers-types vitest miniflare @types/bcryptjs --save-dev
```

---

## 3. 配置 Wrangler 与 Secrets

### 3.1 登录 Cloudflare
```bash
wrangler login
# 浏览器弹出，登录你的 Cloudflare 账户
```

### 3.2 创建 Worker 项目（如果尚未初始化）
```bash
# 如果项目已有 wrangler.jsonc，跳过此步
wrangler init . --type=javascript  # 或 typescript
# 选择 "Yes" for using TypeScript
```

### 3.3 配置 Wrangler (wrangler.jsonc 或 wrangler.toml)

你的项目已有 `wrangler.toml`，确保配置如下：

```toml
name = "worker-auth-api"
main = "src/index.ts"
compatibility_date = "2025-03-19"

# 使用 TypeScript
[build]
command = "npm run build"

[[d1_databases]]
binding = "AUTH_DB"
database_name = "worker-auth-db"
database_id = "TODO"  # 创建后填入

[[kv_namespaces]]
binding = "RATE_LIMIT_KV"
id = "TODO"  # 创建后填入
preview_id = "TODO"

[vars]
JWT_SECRET = "TODO_CHANGE_ME_TO_32_BYTE_RANDOM"  # 必须修改！
ALLOWED_ORIGINS = "http://localhost:3000,http://localhost:8787"

# 生产环境 secrets (不写入 wrangler.toml)
# 使用 wrangler secret put 命令设置
```

### 3.2.1 推荐 npm scripts

在 `package.json` 中添加以下 scripts：

```json
{
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy",
    "build": "esbuild src/index.ts --bundle --outfile=dist/index.js --format=es",
    "test": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:watch": "vitest watch",
    "migrate": "wrangler d1 execute worker-auth-db --file=migrations/001_initial.sql",
    "migrate:dev": "npm run migrate -- --local",
    "db:seed": "tsx tests/helpers/seed.ts",
    "cf-typegen": "wrangler types",
    "cli": "tsx scripts/cli.ts"  // Commander CLI 入口
  }
}
```

### 3.2.2 CLI 工具使用（Commander）

本项目提供统一的 CLI 工具，简化数据库迁移、种子数据、用户管理和邮件发送操作。

**安装依赖**：
```bash
pnpm add commander resend
# 或使用 npm
npm install commander resend
```

**常用命令**：

```bash
# 查看所有可用命令
pnpm cli --help

# 数据库迁移
pnpm cli migrate:list          # 列出所有迁移文件
pnpm cli migrate:up           # 执行所有未应用迁移
pnpm cli migrate:down         # 回滚上一次迁移
pnpm cli migrate:to <version> # 迁移到指定版本

# 种子数据
pnpm cli seed                 # 加载测试数据（执行 tests/helpers/seed.ts）
pnpm cli seed:reset           # 清空数据库并重新 seed

# 用户管理
pnpm cli user:create --email user@example.com --password "Secret123!" --name "John Doe"
# 交互式创建（会提示输入）
pnpm cli user:create --interactive

# 发送确认邮件（sendopt）
pnpm cli sendopt --to user@example.com --type email_verify
pnpm cli sendopt --to user@example.com --type password_reset
# 批量发送（从 CSV 文件）
pnpm cli sendopt:batch --file recipients.csv

# 处理邮件队列（如果实现队列系统）
pnpm cli sendopt:process
```

**环境变量配置**：

CLI 需要以下环境变量（也可设置到 `.dev.vars`）：

```bash
# Resend API Key（用于 sendopt 命令）
RESEND_API_KEY=your_resend_api_key_here

# 数据库连接（自动从 Wrangler 配置读取，通常无需手动设置）
```

**迁移文件**：

迁移脚本放在 `migrations/` 目录，命名格式 `NNN_description.sql`，SQL 为纯文本，支持 up/down（通过另一个目录 down/ 或注释标记，当前实现为简单 up 执行所有）。

示例迁移文件 `migrations/001_initial.sql`：
```sql
-- 初始化用户表
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  email_verified BOOLEAN DEFAULT FALSE,
  password_hash TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
-- ... 其他表
```

**CLI 实现说明**：

- 主入口：`scripts/cli.ts` 使用 `commander` 定义命令结构
- `migrate` 命令：读取 `migrations/*.sql`，按文件名顺序排序执行
- `seed` 命令：导入并运行 `tests/helpers/seed.ts` 的 `seedDatabase()` 函数
- `user:create`：调用 `services/auth.service.ts` 的 `signup()` 方法
- `sendopt`：使用 `resend` SDK 发送邮件，支持 OTP 类型

---

### 3.4 生成 JWT Secret

```bash
# 生成 32 字节随机字符串
openssl rand -base64 32
# 输出示例: xYz7... (保存这个值)

# 设置为 Wrangler secret (推荐，更安全)
wrangler secret put JWT_SECRET --env production
# 会提示输入 secret 值，粘贴刚才生成的字符串

# 同样设置开发环境
wrangler secret put JWT_SECRET --env development
```

**为什么不用 wrangler.toml 的 `[vars]`？**
- `wrangler secret` 存储加密值，不暴露在代码库
- `[vars]` 用于非敏感配置（如 ALLOWED_ORIGINS）

### 3.5 设置 ALLOWED_ORIGINS

开发时可以宽松点：
```bash
wrangler secret put ALLOWED_ORIGINS --env development
# 值: http://localhost:8787,http://localhost:3000
```

生产环境：
```bash
wrangler secret put ALLOWED_ORIGINS --env production
# 值: https://your-api.example.com,https://app.yourdomain.com
```

### 3.6 (可选) Resend API Key

如果要在本地测试 OTP 邮件，需要 [Resend](https://resend.com) API key：

```bash
# 注册 Resend，验证域名，获取 API key
wrangler secret put RESEND_API_KEY --env development
```

---

## 4. 创建 D1 数据库

```bash
# 创建 D1 数据库
wrangler d1 create worker-auth-db

# 输出示例:
# {
#   "database_id": "abc123-def456..."
#   "name": "worker-auth-db"
# }

# 复制 database_id，填入 wrangler.toml 的 [[d1_databases]].database_id
```

### 4.1 初始化 Schema

运行迁移脚本创建表：

```bash
# 方式1: 使用 wrangler d1 execute
wrangler d1 execute worker-auth-db --file=./migrations/001_initial.sql

# 方式2: 本地开发时自动迁移（推荐在代码中添加 bootstrap 逻辑）
# 见下方"本地开发"章节
```

`migrations/001_initial.sql` (参考 data-model.md):
```sql
-- 复制 data-model.md 中的完整 SQL 到这里
```

### 4.2 填充测试数据 (Seed Data)

开发时可能需要填充假数据用于测试。我们使用 `@faker-js/faker` 生成真实数据。

**安装依赖** (已在第2步完成)：
```bash
npm install @faker-js/faker --save-dev
```

**创建种子脚本** `tests/helpers/seed.ts`：

```typescript
import { faker } from '@faker-js/faker';
import { hash } from 'bcryptjs';

// 工厂函数：创建用户
export async function createUser(overrides = {}) {
  const password = 'TestPass123!';
  const passwordHash = await hash(password, 11);

  return {
    id: faker.string.uuid(),
    email: faker.internet.email(),
    email_verified: true,
    password_hash: passwordHash,
    name: faker.person.fullName(),
    avatar_url: faker.image.avatar(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

// 工厂函数：创建文章
export async function createArticle(userId: string, overrides = {}) {
  return {
    id: faker.string.uuid(),
    user_id: userId,
    title: faker.lorem.sentence(3),
    slug: faker.lorem.slug(),
    content: faker.lorem.paragraphs(3),
    excerpt: faker.lorem.paragraph(1),
    status: 'published',
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

// 批量填充数据库
export async function seedDatabase(db: D1Database, userCount = 20) {
  console.log('🗑️  清理现有数据...');
  await db.exec('DELETE FROM articles; DELETE FROM users;');

  console.log(`🌱 生成 ${userCount} 个用户和相关文章...`);
  for (let i = 0; i < userCount; i++) {
    const user = await createUser({});
    await db.prepare(
      `INSERT INTO users (id, email, email_verified, password_hash, name, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      user.id, user.email, user.email_verified, user.password_hash,
      user.name, user.avatar_url, user.created_at, user.updated_at
    ).run();

    // 每个用户 1-3 篇文章
    const articleCount = Math.floor(Math.random() * 3) + 1;
    for (let j = 0; j < articleCount; j++) {
      const article = await createArticle(user.id, {
        status: Math.random() > 0.3 ? 'published' : 'draft',
      });
      await db.prepare(
        `INSERT INTO articles (id, user_id, title, slug, content, excerpt, status, published_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        article.id, article.user_id, article.title, article.slug,
        article.content, article.excerpt, article.status,
        article.published_at, article.created_at, article.updated_at
      ).run();
    }
  }

  console.log('✅ 数据填充完成！');
}

// CLI 执行入口
if (import.meta.url === `file://${process.argv[1]}`) {
  // 本地开发时连接到本地 D1
  const { getPlatformProxy } = await import('wrangler');
  const env = await getPlatformProxy().env;
  seedDatabase(env.AUTH_DB, 20).catch(console.error);
}
```

**运行种子数据**：

```bash
# 方式1: 使用 tsx 直接运行（推荐）
npx tsx tests/helpers/seed.ts

# 方式2: 添加到 package.json scripts
npm run db:seed

# 方式3: 在 wrangler dev 中调用（本地环境）
# 使用 Hono 的 bootstrap 逻辑或单独运行脚本
```

**注意**：生产环境通常不需要 seed 数据（仅真实用户数据）。

---

## 5. 创建 KV 命名空间

```bash
# 创建 KV 用于速率限制
wrangler kv namespace create rate_limit_kv

# 输出示例:
# {"id": "abc123...", "title": "rate_limit_kv"}

# 将 id 填入 wrangler.toml:
# [[kv_namespaces]]
# binding = "RATE_LIMIT_KV"
# id = "abc123..."
```

---

## 6. 本地开发

### 6.1 启动开发服务器

```bash
npm run dev
# 或
wrangler dev

# 输出类似:
# ⡿  worker-auth-api on http://localhost:8787
# ⡿  Using Miniflare 4.x
```

### 6.2 访问开发工具

- **API Swagger UI**: http://localhost:8787/ (chanfana 自动生成)
- **Health Check**: http://localhost:8787/health
- **OpenAPI JSON**: http://localhost:8787/openapi.json

### 6.3 本地环境变量

开发时，Wrangler 会从 `.dev.vars` 加载 secrets（开发环境）：

创建 `.dev.vars`:
```bash
# .dev.vars ( DO NOT COMMIT! )
JWT_SECRET=your-32-byte-secret-here
ALLOWED_ORIGINS=http://localhost:8787
RESEND_API_KEY=re_xxx...
```

**.env 文件不会被自动加载**，必须用 `.dev.vars` 或 `wrangler secret put`

---

## 7. 测试 API 流程

### 7.1 注册 Signup

```bash
curl -X POST http://localhost:8787/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Str0ng!Pass123",
    "name": "Test User"
  }'
```

**响应** (201):
```json
{
  "user": {
    "id": "uuid...",
    "email": "test@example.com",
    "email_verified": false,
    "name": "Test User",
    "created_at": "2025-06-20T..."
  },
  "tokens": {
    "access_token": "eyJ...",
    "refresh_token": "eyJ...",
    "expires_in": 900
  }
}
```

**同时**: 检查邮箱收 OTP（开发环境使用 Resend 测试邮箱或控制台捕获）

---

### 7.2 验证 OTP

```bash
# 查看邮件中的6位码（或本地日志：Miniflare 打印邮件内容）
curl -X POST http://localhost:8787/api/auth/verify-otp \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "otp": "123456"
  }'
```

**响应** (200):
```json
{ "message": "Email verified successfully" }
```

---

### 7.3 登录 Signin

```bash
curl -X POST http://localhost:8787/api/auth/signin \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Str0ng!Pass123"
  }'
```

响应同 signup，返回新的 access_token + refresh_token。

---

### 7.4 受保护端点 - GET /api/me

```bash
# 使用 access_token
ACCESS_TOKEN="eyJ..."  # 从上次响应复制

curl http://localhost:8787/api/me \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**响应** (200):
```json
{
  "id": "...",
  "email": "test@example.com",
  "email_verified": true,
  "name": "Test User",
  "created_at": "...",
  "updated_at": "..."
}
```

---

### 7.5 创建文章

```bash
curl -X POST http://localhost:8787/api/articles \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "My First Article",
    "content": "Hello, this is my first article content...",
    "status": "published"
  }'
```

**响应** (201):
```json
{
  "id": "uuid...",
  "user_id": "...",
  "title": "My First Article",
  "slug": "my-first-article",
  "content": "Hello...",
  "status": "published",
  "published_at": "2025-06-20T...",
  "created_at": "...",
  "updated_at": "...",
  "author_name": "Test User"
}
```

---

### 7.6 公开文章列表

```bash
curl http://localhost:8787/api/articles?page=1&limit=10
```

**响应** (200):
```json
{
  "articles": [
    {
      "id": "...",
      "title": "My First Article",
      "slug": "my-first-article",
      "excerpt": "Hello, this is my first...",
      "published_at": "...",
      "created_at": "...",
      "author_name": "Test User"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 10,
  "total_pages": 1
}
```

---

### 7.7 Token 刷新

```bash
REFRESH_TOKEN="eyJ..."

curl -X POST http://localhost:8787/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refresh_token": "'$REFRESH_TOKEN'"}'
```

**响应** (200): 新双 Token 对（旧 refresh_token 失效）

---

### 7.8 登出

```bash
curl -X POST http://localhost:8787/api/auth/logout \
  -H "Content-Type: application/json" \
  -d '{"refresh_token": "'$REFRESH_TOKEN'"}'
```

**响应** (204 No Content)

---

## 8. 运行测试

```bash
# 所有测试
npm test

# 覆盖率报告
npm run test:coverage

# 开发时监听模式
npm run test:watch
```

**预期的测试结构**:
```
tests/
├── unit/
│   ├── auth/
│   │   ├── signup.test.ts
│   │   ├── signin.test.ts
│   │   └── jwt.test.ts
│   └── articles/
│       ├── create.test.ts
│       └── list.test.ts
├── integration/
│   ├── auth-flow.test.ts  # signup → verify → signin → refresh → logout
│   └── article-crud.test.ts
└── helpers/
    └── test-setup.ts  # Miniflare + D1 测试数据库
```

---

## 9. 常见问题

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
A: 检查 `ALLOWED_ORIGINS` 环境变量是否包含 `http://localhost:8787`。

### Q: 邮件未发送？
A: 本地开发时，Resend 会捕获邮件到测试收件箱（resend.com/dashboard）。确保 `RESEND_API_KEY` 设置正确。

### Q: Rate limiting 在本地工作吗？
A: KV 在本地使用内存模拟（Miniflare），行为与生产一致。重启 Miniflare 会清空 KV。

---

## 10. 生产部署准备

完成本地开发并确保测试通过后：

```bash
# 1. 创建生产 D1 和 KV
wrangler d1 create worker-auth-db --env production
wrangler kv namespace create rate_limit_kv --env production

# 2. 更新 wrangler.toml 的 database_id 和 kv.id

# 3. 设置生产 secrets
wrangler secret put JWT_SECRET --env production
wrangler secret put ALLOWED_ORIGINS --env production
wrangler secret put RESEND_API_KEY --env production  # optional

# 4. 部署到 staging (preview)
git push origin 001-auth-articles-api
# GitHub Actions 或手动:
wrangler deploy --env staging

# 5. 测试 staging 环境
#    https://<your-subdomain>.workers.dev

# 6. 审批后部署生产
wrangler deploy --env production
```

---

**下一步**: 查看 `plan.md` 了解完整开发计划，或运行 `/speckit.implement` 开始编码。

---

## 11. Cron Triggers（定时任务）

Cloudflare Workers 支持内置的 Cron Triggers，无需外部调度器即可执行定时任务。

### 11.1 配置

在 `wrangler.toml` 或 `wrangler.jsonc` 中添加 `triggers.crons`：

```toml
# wrangler.toml
[triggers]
crons = ["0 0 * * *", "*/5 * * * *"]
```

或 `wrangler.jsonc`：
```jsonc
{
  "triggers": {
    "crons": [
      "0 0 * * *",       // 每天 0 点
      "*/5 * * * *"      // 每 5 分钟
    ]
  }
}
```

### 11.2 实现定时任务

创建 `src/triggers/cron.ts`：

```typescript
export async function dailyCleanup() {
  const db = getDb(); // 从 env 获取 D1 数据库实例

  // 清理过期 refresh tokens
  const deletedTokens = await db.exec(
    `DELETE FROM refresh_tokens
     WHERE expires_at < datetime('now') OR (revoked_at IS NOT NULL AND created_at < datetime('now', '-30 days'))`
  );

  // 清理过期 OTP codes
  const deletedOTP = await db.exec(
    `DELETE FROM otp_codes
     WHERE expires_at < datetime('now') OR used_at IS NOT NULL`
  );

  console.log(`[dailyCleanup] Deleted ${deletedTokens} tokens, ${deletedOTP} OTP codes`);
}

export async function processEmailQueue() {
  // TODO: 如果实现邮件队列系统，处理待发送邮件
  // 查询队列、调用 Resend API、更新状态
}
```

在 `src/index.ts` 中导出：
```typescript
export * from './triggers/cron';
```

### 11.3 手动触发测试

本地测试定时任务（需使用 `--remote` 或模拟）：

```bash
# 在 Cloudflare Worker 控制台手动触发
# 或使用 Miniflare 的定时任务模拟（开发阶段）
pnpm cli trigger:daily-cleanup  # 可选的 CLI 辅助命令
```

### 11.4 时区说明

Cloudflare Cron 使用 **UTC 时间**。例如 `0 0 * * *` 表示每天 UTC 00:00。

注意事项：
- `0 0 * * *` 对应北京时间 08:00（UTC+8）
- 根据业务需求调整时间表达式
- 可通过 [crontab.guru](https://crontab.guru) 工具验证表达式

### 11.5 监控与日志

定时任务执行日志会输出到：
- Cloudflare Workers 控制台的 Logs 标签
- 结构化日志（如果启用）包含 `trigger: 'cron'` 标记

建议在任务开始时/结束时添加日志：
```typescript
console.log(JSON.stringify({
  level: 'info',
  message: 'daily cleanup started',
  trigger: 'cron',
  function: 'dailyCleanup',
  timestamp: new Date().toISOString()
}));
```

---

