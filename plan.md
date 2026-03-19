# 项目计划

## 技术栈扩展

### CLI 工具框架
- **Commander.js**: 用于构建命令行界面
  - 支持子命令: `migrate`, `seed`, `user:create`, `sendopt` 等
  - 提供友好的交互体验和错误处理

### 邮件服务
- **Resend**: 事务性邮件发送服务
  - 用于 sendopt 命令发送确认邮件
  - API 集成简单，支持模板

### 数据库迁移
- 使用 commander 实现迁移 CLI
- 支持 up/down 迁移
- 迁移文件存储在 `migrations/` 目录

## Cron Triggers 方案

Cloudflare Workers Cron Triggers 实现定时任务：

### 配置方式
```typescript
// wrangler.jsonc
{
  "triggers": {
    "crons": ["0 0 * * *", "*/5 * * * *"]
  }
}
```

### 定时任务类型
1. **定期清理**: 每天 0 点清理过期数据
2. **周期性同步**: 每 5 分钟同步外部数据（如需要）
3. **邮件队列处理**: 定时处理待发送邮件

### 实现方案
- 创建 `src/triggers/cron.ts`
- 每个定时任务作为独立函数导出
- 使用 `export *` 在 `src/index.ts` 中注册

## 核心任务清单

### 1. CLI 开发
- 安装 commander 依赖
- 创建 `scripts/cli.ts`
- 实现命令:
  - `migrate`: 数据库迁移
  - `seed`: 种子数据
  - `user:create`: 创建用户
  - `sendopt`: 发送邮件确认

### 2. 数据库层完善
- 选择 KV 或 D1 存储
- 设计数据表结构
- 实现 ORM/查询层

### 3. API 端点开发
- 用户注册/登录
- 文章 CRUD
- 权限控制

## 部署考虑

- 使用 Wrangler CLI 部署
- 环境变量配置 (Resend API key, 数据库连接)
- 支持预览环境
