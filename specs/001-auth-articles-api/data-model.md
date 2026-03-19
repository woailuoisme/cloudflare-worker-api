# Data Model: Worker Auth API

**Based on**: `specs/001-auth-articles-api/spec.md`
**Database**: Cloudflare D1 (SQLite)

---

## Entity Definitions

### 1. User (用户)

**Description**: 系统用户，通过邮箱+密码认证。

| Field | Type | Constraints | Index | Description |
|-------|------|-------------|-------|-------------|
| id | TEXT (uuid) | PRIMARY KEY | PK | 用户唯一标识 |
| email | TEXT | NOT NULL, UNIQUE, CHECK (email LIKE '%@%') | ✅ 唯一索引 | 登录邮箱，验证前可能未验证 |
| email_verified | BOOLEAN | DEFAULT FALSE | - | 邮箱是否完成 OTP 验证 |
| password_hash | TEXT | NOT NULL | - | bcryptjs 哈希密码（cost=11） |
| name | TEXT | - | - | 用户显示名称（可空） |
| avatar_url | TEXT | - | - | 头像 URL（可空，支持 CDN） |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | - | 账户创建时间（UTC） |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | - | 最后更新时间（UTC） |

**Relationships**:
- 1:N → Article (author)
- 1:N → RefreshToken

**Validation Rules**:
- Email: Zod `email()` + length <= 254
- Password: min 8 chars, at least 1 upper, 1 lower, 1 digit, 1 special
- Name: optional, max 100 chars if provided

**States**:
- `email_verified = false` → 只能登录不能创建文章（或限制功能）
- `email_verified = true` → 完整权限

**Indexes**:
```sql
CREATE INDEX idx_users_email ON users(email);
-- (email is UNIQUE, index auto-created)
```

---

### 2. Article (文章)

**Description**: 用户创建的内容，支持草稿/发布/归档状态。

| Field | Type | Constraints | Index | Description |
|-------|------|-------------|-------|-------------|
| id | TEXT (uuid) | PRIMARY KEY | PK | 文章唯一标识 |
| user_id | TEXT | NOT NULL, FOREIGN KEY (users.id) ON DELETE CASCADE | ✅ 索引 | 作者 ID |
| title | TEXT | NOT NULL, max 200 | - | 文章标题 |
| slug | TEXT | NOT NULL, UNIQUE | ✅ 唯一索引 | URL-friendly 标识（自动生成） |
| content | TEXT | NOT NULL | - | 文章正文（Markdown 或 HTML） |
| excerpt | TEXT | - | - | 摘要（自动截取 content 前 200 字）|
| status | TEXT | DEFAULT 'draft', CHECK (status IN ('draft','published','archived')) | ✅ 索引 | 文章状态 |
| published_at | DATETIME | - | ✅ 索引 (nullable) | 发布时间（status='published' 时设置） |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | - | 创建时间 |
| updated_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | - | 更新时间 |

**Relationships**:
- N:1 → User (author)

**Validation Rules**:
- Title: required, 1-200 chars
- Content: required, min 1 char, max 100KB (configurable)
- Slug: auto-generated from title: lowercase, hyphen-separated, max 100 chars
- Status: enum { draft, published, archived }

**State Transitions**:
```
draft ──→ published ──→ archived
   ↑                             ↓
   └─────────────────────────────┘ (允许从 published 回到 draft)
```

**Business Rules**:
- Only author can update/delete their article
- GET /articles (public) only returns status='published'
- GET /articles/:id (public) returns 404 if status!='published' (不泄露草稿存在性)
- Publish operation sets `published_at = NOW()` (首次发布)

**Indexes**:
```sql
CREATE INDEX idx_articles_user_id ON articles(user_id);
CREATE INDEX idx_articles_status ON articles(status) WHERE status = 'published';
CREATE INDEX idx_articles_published_at ON articles(published_at DESC);
```

---

### 3. RefreshToken (刷新令牌)

**Description**: 用于获取新 access_token 的令牌，采用旋转机制（one-time use）。

| Field | Type | Constraints | Index | Description |
|-------|------|-------------|-------|-------------|
| id | TEXT (uuid) | PRIMARY KEY | PK | 令牌实例 ID |
| user_id | TEXT | NOT NULL, FOREIGN KEY (users.id) ON DELETE CASCADE | ✅ 索引 | 关联用户 |
| token_hash | TEXT | NOT NULL, UNIQUE | ✅ 唯一索引 | bcrypt 哈希后的令牌（明文只发一次） |
| expires_at | DATETIME | NOT NULL | ✅ 索引 | 过期时间（通常创建后 7 天） |
| revoked_at | DATETIME | - | - | 撤销时间（logout/refresh 时设置） |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | - | 创建时间 |

**Relationships**:
- N:1 → User

**Lifecycle**:
1. **Signin**: Generate random token (32 bytes), hash store, send plain to client
2. **Refresh**: Hash incoming token, lookup by hash, verify not revoked/expired, revoke old, issue new pair
3. **Logout**: Mark revoked_at = NOW() (by hash lookup)
4. **Cleanup**: Cron job daily delete expired+revoked tokens (>30 days)

**Security Notes**:
- NEVER store plain token (only bcrypt hash)
- Use `crypto.randomBytes(32).toString('hex')` for generation (256 bits entropy)
- Revocation check: `revoked_at IS NOT NULL OR expires_at < NOW()`

**Indexes**:
```sql
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);
-- token_hash is UNIQUE, index auto-created
```

---

### 4. OTPCode (一次性密码)

**Description**: 用于邮箱验证和密码重置的 6 位一次性码。

| Field | Type | Constraints | Index | Description |
|-------|------|-------------|-------|-------------|
| id | TEXT (uuid) | PRIMARY KEY | PK | OTP 记录 ID |
| email | TEXT | NOT NULL | ✅ 索引 | 目标邮箱 |
| code | TEXT | NOT NULL | - | 6 位数字字符串（000000-999999） |
| purpose | TEXT | DEFAULT 'email_verify', CHECK (purpose IN ('email_verify','password_reset')) | - | OTP 用途（防混淆） |
| expires_at | DATETIME | NOT NULL | ✅ 索引 | 过期时间（通常 10 分钟） |
| used_at | DATETIME | - | - | 使用时间（验证后设置，防止重放） |
| created_at | DATETIME | DEFAULT CURRENT_TIMESTAMP | - | 创建时间 |

**Relationships**: None (standalone)

**Validation Rules**:
- Code: 6 digits, numeric only
- Purpose: enum { email_verify, password_reset }
- Lifetime: 10 minutes (600 seconds)
- One-time use: reject if `used_at IS NOT NULL`

**Business Rules**:
- 同一 email 最多同时存在 3 个未使用 OTP（防轰炸）
- 验证成功后立即设置 `used_at = NOW()` (即使并发请求也拒绝)
- 每小时最多申请 5 次 OTP（通过 KV 速率限制，非此表）

**Indexes**:
```sql
CREATE INDEX idx_otp_codes_email ON otp_codes(email);
CREATE INDEX idx_otp_codes_expires ON otp_codes(expires_at);
-- Compound index for lookup + validation:
CREATE INDEX idx_otp_codes_active ON otp_codes(email, code, purpose, expires_at) WHERE used_at IS NULL;
```

---

### 5. RateLimit (分布式速率限制 - KV 存储)

**Description**: 基于 Cloudflare KV 的分布式令牌桶，支持跨 Worker 实例限制。

**Storage**: Cloudflare KV namespace `rate_limit_kv`

**Key Format**:
- Global IP limit: `rl:ip:{ipAddress}` (e.g., `rl:ip:192.168.1.1`)
- Authenticated user limit: `rl:user:{userId}` (e.g., `rl:user:550e8400-e29b-41d4-a716-446655440000`)
- Endpoint-specific: `rl:ep:{ip}:{method}:{path}` (e.g., `rl:ep:192.168.1.1:POST:/api/auth/signin`)

**Value Format** (JSON):
```json
{
  "count": 5,
  "reset": 1718899200,
  "window": 900
}
```

**Logic**:
```typescript
// Fixed Window Algorithm (simpler, consistent per window)
const now = Math.floor(Date.now() / 1000);
const windowStart = Math.floor(now / windowSeconds) * windowSeconds;
const reset = windowStart + windowSeconds;
const key = `rl:ip:${ip}`;
const record = await kv.get(key);
if (!record || record.reset < windowStart) {
  // Fresh window
  if (limit === 0) return { allowed: true }; // unlimited
  await kv.put(key, JSON.stringify({ count: 1, reset, window: windowSeconds }));
  return { allowed: true, remaining: limit - 1 };
} else if (record.count < limit) {
  // Within limit
  record.count++;
  await kv.put(key, JSON.stringify(record));
  return { allowed: true, remaining: limit - record.count };
} else {
  // Rate limit exceeded
  return { allowed: false, retryAfter: record.reset - now };
}
```

**Policies**:
| Scope | Key Pattern | Window | Limit |
|-------|-------------|--------|-------|
| Global | `rl:ip:{ip}` | 60s | 100 req/min |
| Signin | `rl:ip:{ip}` | 900s (15min) | 5 failures |
| Signup | `rl:email:{emailHash}` | 3600s (1h) | 5 attempts |
| OTP | `rl:otp:{emailHash}` | 3600s (1h) | 5 codes |
| Password reset | `rl:pwd:{emailHash}` | 900s (15min) | 3 attempts |

**Important**: Use email hash for email-based limits (avoid PII in KV).

---

## Relationships (ERD)

```mermaid
erDiagram
    User ||--o{ Article : writes
    User ||--o{ RefreshToken : owns
    User ||--o{ OTPCode : receives

    User {
        TEXT id PK
        TEXT email UK
        BOOLEAN email_verified
        TEXT password_hash
        TEXT name
        TEXT avatar_url
        DATETIME created_at
        DATETIME updated_at
    }

    Article {
        TEXT id PK
        TEXT user_id FK
        TEXT title
        TEXT slug UK
        TEXT content
        TEXT excerpt
        TEXT status
        DATETIME published_at
        DATETIME created_at
        DATETIME updated_at
    }

    RefreshToken {
        TEXT id PK
        TEXT user_id FK
        TEXT token_hash UK
        DATETIME expires_at
        DATETIME revoked_at
        DATETIME created_at
    }

    OTPCode {
        TEXT id PK
        TEXT email
        TEXT code
        TEXT purpose
        DATETIME expires_at
        DATETIME used_at
        DATETIME created_at
    }
```

---

## Migration Scripts

### Initial Schema (v1.0.0)

```sql
-- users table
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  email_verified BOOLEAN DEFAULT FALSE,
  password_hash TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_email ON users(email);

-- articles table
CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  content TEXT NOT NULL,
  excerpt TEXT,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  published_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX idx_articles_user_id ON articles(user_id);
CREATE INDEX idx_articles_status ON articles(status);
CREATE INDEX idx_articles_published_at ON articles(published_at DESC);

-- refresh_tokens table
CREATE TABLE refresh_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);

-- otp_codes table
CREATE TABLE otp_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code TEXT NOT NULL,
  purpose TEXT DEFAULT 'email_verify' CHECK (purpose IN ('email_verify','password_reset')),
  expires_at DATETIME NOT NULL,
  used_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_otp_codes_email ON otp_codes(email);
CREATE INDEX idx_otp_codes_expires ON otp_codes(expires_at);
CREATE INDEX idx_otp_codes_active ON otp_codes(email, code, purpose, expires_at) WHERE used_at IS NULL;
```

---

## Data Access Patterns (D1 Queries)

### Common Query Examples

**Find user by email**:
```sql
SELECT id, email, email_verified, password_hash, name, avatar_url, created_at, updated_at
FROM users
WHERE email = ?;
```

**Find user by ID (authenticated)**:
```sql
SELECT id, email, email_verified, name, avatar_url, created_at, updated_at
FROM users
WHERE id = ?;
```

**Insert user (signup)**:
```sql
INSERT INTO users (id, email, password_hash, name, avatar_url)
VALUES (?, ?, ?, ?, ?);
```

**Update user profile**:
```sql
UPDATE users
SET name = ?, avatar_url = ?, updated_at = CURRENT_TIMESTAMP
WHERE id = ?;
```

**Create article**:
```sql
INSERT INTO articles (id, user_id, title, slug, content, excerpt, status)
VALUES (?, ?, ?, ?, ?, ?, ?);
```

**Get published articles (public list)**:
```sql
SELECT a.id, a.title, a.slug, a.excerpt, a.published_at, a.created_at, u.name as author_name
FROM articles a
JOIN users u ON a.user_id = u.id
WHERE a.status = 'published'
ORDER BY a.published_at DESC
LIMIT ? OFFSET ?;
```

**Get single published article (public)**:
```sql
SELECT a.*, u.name as author_name, u.avatar_url as author_avatar
FROM articles a
JOIN users u ON a.user_id = u.id
WHERE a.id = ? AND a.status = 'published';
```

**Get user's own articles (including drafts)**:
```sql
SELECT * FROM articles
WHERE user_id = ?
ORDER BY updated_at DESC;
```

**Update article (author only)**:
```sql
UPDATE articles
SET title = ?, content = ?, excerpt = ?, status = ?, updated_at = CURRENT_TIMESTAMP
WHERE id = ? AND user_id = ?;
```

**Delete article**:
```sql
DELETE FROM articles WHERE id = ? AND user_id = ?;
```

**Store refresh token**:
```sql
INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at)
VALUES (?, ?, ?, ?);
```

**Lookup and revoke refresh token**:
```sql
SELECT id, user_id, expires_at, revoked_at
FROM refresh_tokens
WHERE token_hash = ?;
-- Then update:
UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE id = ?;
```

**Publish article**:
```sql
UPDATE articles
SET status = 'published', published_at = CASE WHEN published_at IS NULL THEN CURRENT_TIMESTAMP ELSE published_at END, updated_at = CURRENT_TIMESTAMP
WHERE id = ? AND user_id = ?;
```

---

## Data Integrity Constraints

- `ON DELETE CASCADE` on all FK relationships (user deletion removes their articles & tokens)
- `CHECK` constraints on enum fields (`status`, `purpose`)
- `UNIQUE` constraints on `email`, `slug`, `token_hash`
- Timestamps auto-updated via `DEFAULT CURRENT_TIMESTAMP` for creates
- Application layer updates `updated_at` on record modification

---

**END OF DATA MODEL**
