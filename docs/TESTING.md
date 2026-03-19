# Testing Guide

This document outlines the testing setup and best practices for the project.

## Test Infrastructure

### Vitest Configuration

The project uses **Vitest** with **Miniflare** for testing Cloudflare Workers.

Key features:

- **Environment**: Miniflare 4 simulates Cloudflare Workers environment (D1, KV, etc.)
- **Isolation**: Each test suite gets a fresh database (persisted: false)
- **TypeScript**: Full TypeScript support with strict type checking
- **Coverage**: Built-in coverage reporting with thresholds (80% recommended)

### Test Types

#### Unit Tests (`tests/unit/`)

Test individual units (functions, utilities, middleware) in isolation.

```typescript
import { describe, it, expect } from 'vitest';
import { bcrypt } from '../src/lib/bcrypt';

describe('bcrypt', () => {
  it('should hash password correctly', async () => {
    const hash = await bcrypt.hash('password');
    expect(hash).toBeTypeOf('string');
    expect(hash.length).toBeGreaterThan(20);
  });
});
```

#### Integration Tests (`tests/integration/`)

Test complete API endpoints with real D1/KV databases.

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { createWorker } from './helpers/create-worker';

describe('API Integration', () => {
  let client: WorkerTestClient;

  beforeEach(async () => {
    client = await createWorker();
  });

  afterEach(async () => {
    await client.dispose();
  });

  it('should handle API request', async () => {
    const res = await client.post('/api/auth/signup', {
      email: 'test@example.com',
      password: 'Test123!',
    });
    const data = await client.json(res);

    expect(res.status).toBe(201);
    expect(data.success).toBe(true);
    expect(data.data).toHaveProperty('user');
  });
});
```

## Test Helpers

### `WorkerTestClient`

A supertest-like client for making HTTP requests to the Worker.

```typescript
import { createWorker } from './helpers/create-worker';

const client = await createWorker();

// Make requests
const res = await client.get('/api/me', {
  headers: { Authorization: `Bearer ${token}` },
});

const data = await client.json(res);
```

Features:

- `.get()`, `.post()`, `.put()`, `.delete()`, `.patch()`
- Automatic JSON serialization
- Response parsing helpers

### `factory`

Factory functions for generating test data.

```typescript
import { userFactory, articleFactory, hashPassword } from './helpers/factory';

// Create user data
const user = userFactory.create({ email: 'test@example.com' });
const passwordHash = await hashPassword(user.password);

// Create verified user
const verifiedUser = userFactory.verified();

// Create articles
const article = articleFactory.create({ user_id: user.id });
const published = articleFactory.published();
```

### `seed`

Database seeding utilities.

```typescript
import { seedVerifiedUser, seedArticle, clearDatabase } from './helpers/seed';

// Clear DB
await clearDatabase(env);

// Seed user
const user = await seedVerifiedUser(env, {
  email: 'test@example.com',
  password: 'Test123!',
});

// Seed article
const article = await seedArticle(env, { status: 'published' });
```

### `assertions`

Custom assertions for API responses.

```typescript
import {
  assertSuccessResponse,
  assertErrorResponse,
  assertValidationError,
  assertPaginatedResponse,
  assertUserStructure,
} from './helpers/assertions';

// Success response
assertSuccessResponse(data, expectedData);

// Error response
assertErrorResponse(data, 401);

// Validation error
assertValidationError(data, {
  email: ['Email is required'],
  password: ['Password too short'],
});

// Paginated response
assertPaginatedResponse(data, 10); // 10 items

// Structure validation
assertUserStructure(data.data.user);
```

## Running Tests

```bash
# Run all tests
pnpm test

# Run with watch mode
pnpm test:watch

# Run with coverage
pnpm test:coverage

# Run specific test file
pnpm test auth-flow.test.ts

# Run with pattern
pnpm test -- -t "POST /api/auth/signup"
```

## Test Database

### Schema

Tests use an in-memory D1 database with schema from `migrations/001_initial.sql`.

### Isolation

- Each test suite runs in a fresh Miniflare instance
- Database is cleared in `beforeEach` using `clearDatabase()`
- KV is non-persisted, reset with each instance

### Seeding

Use factory/seed helpers to create test data:

```typescript
beforeEach(async () => {
  const user = await seedVerifiedUser(env);
  await seedArticle(env, { user_id: user.id, status: 'published' });
});
```

## Best Practices

### 1. Test Isolation

Tests should be independent and not rely on state from other tests.

```typescript
// ✅ Good
beforeEach(async () => {
  await clearDatabase(env);
  await seedVerifiedUser(env);
});

// ❌ Bad - relies on data from other tests
it('should update article', async () => {
  // assumes article exists from previous test
});
```

### 2. Descriptive Test Names

```typescript
// ✅ Good
it('should reject unverified email during signin', async () => {});
it('should return 404 for non-existent article', async () => {});
it('should validate email format on signup', async () => {});

// ❌ Bad
it('should signin work', async () => {});
it('test article', async () => {});
```

### 3. Arrange-Act-Assert (AAA)

```typescript
// ✅ Good
it('should create user', async () => {
  // Arrange
  const email = 'test@example.com';

  // Act
  const res = await client.post('/api/auth/signup', { email });

  // Assert
  expect(res.status).toBe(201);
});

// ❌ Bad - mixed concerns
it('should create user', async () => {
  const res = await client.post('/api/auth/signup', { email: 'test@example.com' });
  expect(res.status).toBe(201); // assert before checking data
  const data = await client.json(res);
  expect(data.success).toBe(true); // mixed act/assert
});
```

### 4. Use Custom Assertions

```typescript
// ✅ Good - clean and readable
assertSuccessResponse(data, { user: expect.objectContaining({ email }) });
assertValidationError(errorData, { email: ['Required'] });

// ❌ Bad - repetitive
expect(data.success).toBe(true);
expect(data.code).toBe(200);
expect(data.data.user.email).toBe(email);
```

### 5. Setup/Teardown Pattern

```typescript
// ✅ Good - proper cleanup
let client: WorkerTestClient;

beforeEach(async () => {
  client = await createWorker();
  env = (client as any).miniflare.getBindings();
  await clearDatabase(env);
});

afterEach(async () => {
  await client.dispose();
});

// ❌ Bad - no cleanup
it('test', async () => {
  const client = await createWorker();
  // forget to dispose
});
```

## Coverage

### Running with Coverage

```bash
pnpm test:coverage
```

Coverage report generated in `coverage/` directory.

### Thresholds

Configured in `vitest.config.ts`:

```typescript
coverage: {
  thresholds: {
    lines: 80,
    functions: 80,
    branches: 80,
    statements: 80,
  },
},
```

### What to Exclude from Coverage

- Test files (`*.test.ts`, `*.spec.ts`)
- Contracts/interfaces
- Helper utilities that are exercised indirectly

## Mocking

### External Services

Mock external services (Resend, etc.) in tests:

```typescript
import { Resend } from 'resend';

// Mock Resend
vi.mock('resend', () => ({
  Resend: vi.fn().mockImplementation(() => ({
    emails: {
      send: vi.fn().mockResolvedValue({ data: { id: 'em_test' } }),
    },
  })),
}));
```

### Environment Variables

Set test-specific env vars in `createWorker()`:

```typescript
const client = await createWorker({
  JWT_SECRET: 'test-secret',
  RESEND_API_KEY: 'mock-key',
});
```

## Debugging Tests

### Verbose Output

```bash
pnpm test -- --reporter=verbose
```

### Run Specific Test

```bash
pnpm test auth-flow.test.ts
```

### Debug with Breakpoints

Use VS Code debugger with `vitest` configuration:

```json
{
  "configurations": [
    {
      "name": "Debug Tests",
      "type": "node",
      "request": "launch",
      "program": "${workspaceRoot}/node_modules/vitest/vitest.mjs",
      "args": ["run", "--threads", "false", "--coverage", "false"],
      "env": { "NODE_ENV": "test" }
    }
  ]
}
```

## CI/CD Integration

### GitHub Actions Example

```yaml
- name: Run tests
  run: pnpm test -- --coverage --reporter=json --reporter=junit

- name: Upload coverage
  uses: codecov/codecov-action@v3
  with:
    files: ./coverage/lcov.info
```

## Future Improvements

- [ ] Add E2E tests with actual HTTP requests (using `workerd` or `wrangler dev`)
- [ ] Implement snapshot testing for OpenAPI specs
- [ ] Add performance benchmarks
- [ ] Set up test data factories for all entities
- [ ] Add integration tests for cron triggers

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Miniflare Documentation](https://miniflare.dev/)
- [Cloudflare Workers Testing](https://developers.cloudflare.com/workers/testing/)
