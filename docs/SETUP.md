# Manual Setup Steps

After running `speckit.implement`, some steps require manual execution or Cloudflare credentials.

## Required: Create D1 Database

```bash
# Login to Cloudflare (if not already)
wrangler login

# Create D1 database
wrangler d1 create worker-auth-db

# Copy the database_id from output
# Update wrangler.toml:
#   [[d1_databases]].database_id = "your-database-id-here"
```

## Required: Create KV Namespace

```bash
# Create KV namespace for rate limiting
wrangler kv namespace create rate_limit_kv

# Copy the id and preview_id from output
# Update wrangler.toml:
#   [[kv_namespaces]].id = "your-kv-id"
#   [[kv_namespaces]].preview_id = "your-preview-id"
```

## Optional: Set Secrets (Production)

```bash
# Generate JWT_SECRET if not already
openssl rand -base64 32

# Set for production
wrangler secret put JWT_SECRET --env production
wrangler secret put ALLOWED_ORIGINS --env production
wrangler secret put RESEND_API_KEY --env production  # if using Resend
```

## After Setting Up Resources

1. Run migrations:
   ```bash
   pnpm migrate:dev   # local
   # or
   pnpm migrate       # remote
   ```

2. Start dev server:
   ```bash
   pnpm dev
   ```

3. Seed database (optional):
   ```bash
   pnpm db:seed
   ```
