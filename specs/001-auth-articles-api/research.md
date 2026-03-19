# Research Findings: Authentication & Articles API on Cloudflare Workers

**Feature**: Full JWT Auth System + Article Management
**Date**: 2025-06-20
**Branch**: 001-auth-articles-api

## Research Topics & Decisions

---

### 1. JWT Library for Cloudflare Workers

**Question**: Which JWT library works optimally in Workers environment?

**Research**:
- `jose` (jose-org/jose): ✅ **Winner**
  - Pure WebCrypto API based, no native dependencies
  - Supports HS256, RS256, ES256
  - Actively maintained, tree-shakable
  - Small bundle size (~20KB)
  - Works in Workers, Deno, Node, browsers
- `@auth/jwt`: Designed for NextAuth.js, heavy dependency
- Custom implementation: Risky, security-critical

**Decision**: Use `jose` for JWT signing/verification.

**Rationale**: Small, pure JS, WebCrypto native, security audited.

**Alternatives Considered**: `@auth/jwt` (rejected - overkill), `jsonwebtoken` (rejected - uses Node crypto)

---

### 2. Password Hashing in Workers

**Question**: bcrypt doesn't work in Workers (no native addons). Alternative?

**Research**:
- `bcryptjs`: ✅ **Winner**
  - Pure JavaScript implementation of bcrypt
  - Compatible with Workers (no native code)
  - Same output as bcrypt (interoperable)
  - Performance: ~10x slower than native, but acceptable for auth endpoints (not high-frequency)
  - Cost factor 10-12 rounds
- `argon2-browser`: Also pure JS, but argon2 less common than bcrypt
- `@napi-rs/bcrypt`: ❌ Native addon, doesn't work in Workers

**Decision**: Use `bcryptjs` with cost factor 11.

**Rationale**: Maximizes compatibility with existing bcrypt ecosystems; Workers constraints demand pure JS.

**Performance Note**: Signup/login are low-frequency operations; bcryptjs ~100ms per hash at cost 11 is acceptable (-users tolerate 1-2s login latency).

---

### 3. OTP Email Service

**Question**: How to send OTP emails in production?

**Research**:
- **Resend** (resend.com): ✅ **Winner**
  - API-first, HTTP-based, simple integration
  - Free tier: 100 emails/day, 3,000/month
  - Designed for transactional emails
  - Webhook support for delivery status
  - JavaScript SDK available
- **SendGrid**: More complex, requires domain verification, overkill for OTP-only
- **Cloudflare Email Workers**: Experimental, sends via Cloudflare but needs custom SMTP integration
- **AWS SES**: Good but AWS ecosystem lock-in

**Decision**: Use Resend for OTP emails.

**Rationale**: Simple API, generous free tier, developer-friendly; fits small-to-medium scale.

**Implementation**:
- Store Resend API key in Wrangler secret `RESEND_API_KEY`
- Use Resend's `sendEmail` endpoint
- Email template: 6-digit code, 10min expiry

---

### 4. Rate Limiting Strategy

**Question**: Distributed rate limiting across Workers instances?

**Research**:
Workers are stateless; rate limiting must use shared store:

- **Cloudflare KV** (recommended):
  - Pros: Built-in, globally replicated, TTL support, cheap
  - Cons: eventual consistency (but fine for rate limiting ~1s resolution)
  - Implementation: Slim (token bucket) or fixed window
- **D1** (for complex rules):
  - Overkill for simple rate limiting
  - Adds DB load
- **In-memory** (per-instance):
  - ❌ Won't work (stateless)

**Decision**: Use KV for rate limiting.

**Rationale**: Built-in, eventual consistency acceptable for 1-minute windows, TTL auto-expire.

**Implementation**:
- KV namespace: `rate_limit_kv` (create via `wrangler kv namespace create`)
- Key: `rl:{ip}` or `rl:user:{userId}` for authenticated
- Value: `{ count: number, reset: timestamp }`
- Limits: 100 req/min general, 5 signin/15min per IP

---

### 5. Refresh Token Storage & Rotation

**Question**: How to store refresh tokens securely with rotation?

**Research**:
Best practice: **Hash refresh tokens** (like passwords), store only hash.

**Design**:
- Table `refresh_tokens`:
  - `id` (uuid)
  - `user_id` (foreign key)
  - `token_hash` (bcrypt hash)
  - `expires_at` (datetime)
  - `revoked_at` (nullable)
  - `created_at`, `updated_at`

**Flow**:
1. Signin: Generate refresh token (cryptographically random 32B), hash store, send plain to client
2. Refresh endpoint:
   - Hash incoming token
   - Lookup by `token_hash` (exact match)
   - Verify not revoked/expired
   - Revoke old token (`revoked_at = now()`)
   - Issue new access + refresh tokens
3. Logout: Revoke token by hash
4. Token cleanup: Delete expired tokens daily (cron Worker or D1 cleanup script)

**Decision**: Follow OAuth 2.0 Refresh Token Rotation pattern.

**Rationale**: Prevents token replay attacks; stolen refresh token usable only once.

**Reference**: RFC 6819, OAuth 2.0 Threat Model

---

### 6. D1 Schema Design

**Question**: Optimal schema for users, articles, tokens?

**Decision**: Use normalized relational schema:

```sql
-- Users
CREATE TABLE users (
  id TEXT PRIMARY KEY, -- uuid v4
  email TEXT UNIQUE NOT NULL,
  email_verified BOOLEAN DEFAULT FALSE,
  password_hash TEXT NOT NULL,
  name TEXT,
  avatar_url TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_email ON users(email);

-- Articles
CREATE TABLE articles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  content TEXT NOT NULL,
  excerpt TEXT,
  status TEXT DEFAULT 'draft', -- draft, published, archived
  published_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX idx_articles_user_id ON articles(user_id);
CREATE INDEX idx_articles_status ON articles(status);
CREATE INDEX idx_articles_published_at ON articles(published_at);

-- Refresh Tokens
CREATE TABLE refresh_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);

-- OTP Codes (for password reset)
CREATE TABLE otp_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code TEXT NOT NULL, -- 6-digit
  expires_at DATETIME NOT NULL,
  used_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_otp_codes_email ON otp_codes(email);
CREATE INDEX idx_otp_codes_expires ON otp_codes(expires_at);
```

**Rationale**: Normalized for consistency, cascade deletes, proper indexes for query performance.

---

### 7. CORS Configuration

**Question**: Per-endpoint CORS or global middleware?

**Decision**: Global middleware with configurable per-endpoint override.

**Implementation**:
```typescript
const corsMiddleware = (allowedOrigins: string[]) => async (c: Context) => {
  const origin = c.req.header('Origin');
  if (origin && allowedOrigins.includes(origin)) {
    c.res.headers.set('Access-Control-Allow-Origin', origin);
    c.res.headers.set('Access-Control-Allow-Credentials', 'true');
  }
  if (c.req.method === 'OPTIONS') {
    c.res.headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    c.res.headers.set('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    return c.text(null, 204);
  }
};
```

**Production Config**: Use Wrangler variable `ALLOWED_ORIGINS` (comma-separated).

---

### 8. Structured Logging Helper

**Question**: How to standardize logs across Workers?

**Decision**: Create lightweight logger utility:

```typescript
interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  trace_id?: string;
  user_id?: string;
  endpoint?: string;
  duration_ms?: number;
  meta?: Record<string, any>;
}

export function log(c: Context, level: LogEntry['level'], message: string, meta?: Record<string, any>): void {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    trace_id: c.req.header('X-Trace-ID') || crypto.randomUUID(),
    endpoint: c.req.path,
    ...(c.req.auth && { user_id: extractUserId(c.req.auth) }),
    ...(meta || {}),
  };
  console.log(JSON.stringify(entry));
}
```

**Rationale**: Workers console logs go to Cloudflare dashboard; JSON format enables filtering/analysis.

---

### 9. Error Handling Standardization

**Question**: Consistent error responses that align with OpenAPI?

**Decision**: Create error classes with HTTP status mapping:

```typescript
class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

// Usage:
throw new AppError(400, 'VALIDATION_ERROR', 'Invalid input', { field: 'email' });

// Global error handler middleware:
app.onError(async (e, c) => {
  if (e instanceof AppError) {
    return c.json({ error: e.code, message: e.message, details: e.details }, e.status);
  }
  // Unknown errors: log + 500
  log(c, 'error', 'Unhandled exception', { error: e.message, stack: e.stack });
  return c.json({ error: 'INTERNAL_ERROR', message: 'Internal server error' }, 500);
});
```

**Rationale**: Type-safe error codes, consistent JSON format, mapping to OpenAPI responses.

---

## Architecture Decisions Summary

### Technology Stack (Finalized)
| Component | Choice | Version |
|-----------|--------|---------|
| Runtime | Cloudflare Workers | >= v4.75.0 |
| Framework | Hono | ^4.6.20 |
| API Schema | OpenAPI 3.1 | via chanfana |
| Validation | Zod | ^3.24.1 |
| Database | D1 (SQLite) | -- |
| Auth | JWT (HS256) | via `jose` |
| Password Hash | bcryptjs | ^2.4.3 |
| Email | Resend API | -- |
| Testing | Vitest + Miniflare | ^4.x |
| TypeScript | strict mode | ^5.x |

### Security Decisions
- ✅ Refresh token rotation (one-time use)
- ✅ bcrypt cost 11 (balance security/performance)
- ✅ Rate limiting via KV (100 req/min, 5 signin/15min)
- ✅ OTP 6-digit, 10min expiry
- ✅ Secrets: Wrangler variables only
- ✅ CORS whitelist from env var

### Performance Optimizations
- ✅ Bundle target: esbuild, minify, tree-shake
- ✅ Cache: User profile queries (5min KV cache)
- ✅ Query limits: max 5 D1 queries per request
- ✅ Indexes: All WHERE/JOIN fields indexed

### Observability Plan
- ✅ JSON structured logs (timestamp, level, trace_id, user_id, endpoint, duration_ms)
- ✅ Performance: Custom middleware to measure request duration
- ✅ Error tracking: Global error handler logs stack traces

---

**Next Steps**: With this research, proceed to Phase 1 (Design & Contracts) to generate:
- `data-model.md` (entity definitions)
- `contracts/` (API endpoint contracts)
- `quickstart.md` (developer quick start guide)
- Update agent context
