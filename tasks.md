# 开发任务清单

## 高优先级任务

### [P0] CLI 工具开发
- [ ] 安装 commander: `pnpm add commander`
- [ ] 创建 `scripts/cli.ts` 主入口文件
- [ ] 实现 `migrate` 命令
  - [ ] 创建 `migrations/` 目录
  - [ ] 实现 migrate up/down 逻辑
- [ ] 实现 `seed` 命令
  - [ ] 创建 `scripts/seed.ts`
  - [ ] 添加示例种子数据
- [ ] 实现 `user:create` 命令
  - [ ] 用户创建逻辑
  - [ ] 密码哈希
- [ ] 实现 `sendopt` 命令
  - [ ] Resend 集成
  - [ ] 邮件模板
  - [ ] 从数据库读取待发送列表

### [P1] 邮件服务集成
- [ ] 安装 Resend SDK: `pnpm add resend`
- [ ] 配置 Resend API key (环境变量)
- [ ] 创建邮件模板
- [ ] 实现发送队列（可选）

### [P2] 数据库层
- [ ] 选择存储方案 (KV vs D1)
- [ ] 创建数据表/命名空间设计
- [ ] 实现数据库访问层

## 中优先级任务

### [P2] Cron Triggers
- [ ] 创建 `src/triggers/cron.ts`
- [ ] 实现定期清理任务（每天 0 点）
- [ ] 实现邮件队列处理任务（每 5 分钟）
- [ ] 在 `wrangler.jsonc` 配置 crons

### [P3] API 端点
- [ ] 用户注册端点
- [ ] 用户登录端点
- [ ] 文章列表/详情
- [ ] 文章创建/更新/删除

## 测试任务
- [ ] CLI 命令单元测试
- [ ] API 端点集成测试
- [ ] Cron triggers 测试
