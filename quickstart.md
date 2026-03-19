# 快速入门指南

## 环境准备

1. 注册 [Cloudflare Workers](https://workers.dev) 账户
2. 克隆项目并安装依赖：
   ```bash
   pnpm install
   ```
3. 登录 Cloudflare：
   ```bash
   wrangler login
   ```

## CLI 工具使用

本项目提供了强大的 CLI 工具，帮助您快速开发和管理。

### 安装依赖

CLI 需要以下依赖：
```bash
pnpm add commander resend
```

### 常用命令

#### 数据库迁移

```bash
# 查看所有迁移
pnpm cli migrate:list

# 执行迁移
pnpm cli migrate:up

# 回滚迁移
pnpm cli migrate:down

# 迁移到指定版本
pnpm cli migrate:to <version>
```

#### 种子数据

```bash
# 加载种子数据
pnpm cli seed

# 清空并重新加载
pnpm cli seed:reset
```

#### 用户管理

```bash
# 创建新用户
pnpm cli user:create --email user@example.com --password secret123

# 批量创建用户
pnpm cli user:bulk --file users.json
```

#### 发送确认邮件 (sendopt)

```bash
# 发送单封邮件
pnpm cli sendopt --to user@example.com --type confirmation

# 批量发送
pnpm cli sendopt:batch --file recipients.csv

# 处理邮件队列
pnpm cli sendopt:process
```

### 配置 Resend 邮件服务

1. 获取 Resend API key：
   - 访问 [resend.com](https://resend.com)
   - 创建账户并获取 API key

2. 配置环境变量：
   ```bash
   # .dev.vars
   RESEND_API_KEY=your_api_key_here
   RESEND_FROM_EMAIL=noreply@yourdomain.com
   ```

3. 更新 `wrangler.jsonc` 添加环境变量：
   ```jsonc
   {
     "vars": {
       "RESEND_API_KEY": "your_api_key",
       "RESEND_FROM_EMAIL": "noreply@yourdomain.com"
     }
   }
   ```

## 开发流程

### 1. 启动开发服务器

```bash
pnpm dev
```

访问 `http://localhost:8787` 查看 Swagger 文档和测试 API。

### 2. 数据库设计

根据业务需求设计表结构，创建迁移文件：

```bash
pnpm cli migrate:create add_users_table
```

### 3. 开发 API 端点

在 `src/endpoints/` 添加新的端点文件。

### 4. 测试

使用 Swagger UI 或 curl 测试 API。

### 5. 部署

```bash
pnpm deploy
```

## Cron Triggers（定时任务）

### 配置

在 `wrangler.jsonc` 中添加：

```jsonc
{
  "triggers": {
    "crons": [
      "0 0 * * *",      // 每天 0 点清理过期数据
      "*/5 * * * *"     // 每 5 分钟处理邮件队列
    ]
  }
}
```

### 实现

在 `src/triggers/cron.ts` 中定义任务：

```typescript
export async function dailyCleanup() {
  // 清理逻辑
}

export async function processEmailQueue() {
  // 邮件处理逻辑
}
```

## 项目结构

```
src/
├── endpoints/      # API 端点
├── triggers/       # Cron triggers
├── lib/           # 工具函数
├── index.ts       # 主入口
scripts/
├── cli.ts         # CLI 工具
└── seed.ts        # 种子数据
migrations/        # 数据库迁移文件
tests/            # 测试文件
```

## 常见问题

### CLI 命令找不到
确保已安装 commander 依赖：
```bash
pnpm add commander
```

### 邮件发送失败
- 检查 RESEND_API_KEY 是否正确
- 确认发件邮箱已验证（Resend 要求）

### 本地开发环境变量
创建 `.dev.vars` 文件存储敏感信息，Git 已忽略。

## 更多资源

- [Chanfana 文档](https://chanfana.pages.dev/)
- [Hono 文档](https://hono.dev/docs)
- [Cloudflare Workers 文档](https://developers.cloudflare.com/workers/)
- [Commander.js 文档](https://commanderjs.org/)
- [Resend 文档](https://resend.com/docs)
