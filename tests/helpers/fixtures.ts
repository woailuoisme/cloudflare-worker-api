/**
 * Test Fixtures - Factory functions for generating test data
 *
 * Uses @faker-js/faker for realistic data generation.
 */

import { faker } from '@faker-js/faker';

/**
 * Generate a random UUID (v4)
 */
export function uuid(): string {
  return faker.string.uuid();
}

/**
 * Create a fake user object (not persisted to DB)
 */
export async function createUser(overrides: Partial<{
  id: string;
  email: string;
  email_verified: boolean;
  password: string;
  name: string;
  avatar_url: string;
  created_at: string;
  updated_at: string;
}> = {}): Promise<{
  id: string;
  email: string;
  email_verified: boolean;
  password_hash: string;
  name?: string | null;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}> {
  const password = overrides.password || 'TestPass123!';
  const { hash } = await import('bcryptjs');
  const passwordHash = await hash(password, 11);

  return {
    id: overrides.id || uuid(),
    email: overrides.email || faker.internet.email(),
    email_verified: overrides.email_verified ?? false,
    password_hash: passwordHash,
    name: overrides.name ?? (faker.helpers.arrayElement([null, undefined]) ? null : faker.person.fullName()),
    avatar_url: overrides.avatar_url ?? (Math.random() > 0.5 ? faker.image.avatar() : null),
    created_at: overrides.created_at || new Date().toISOString(),
    updated_at: overrides.updated_at || new Date().toISOString(),
  };
}

/**
 * Create a fake article object
 */
export async function createArticle(
  userId: string,
  overrides: Partial<{
    id: string;
    title: string;
    slug: string;
    content: string;
    excerpt: string;
    status: 'draft' | 'published' | 'archived';
    published_at: string | null;
    created_at: string;
    updated_at: string;
  }> = {}
): Promise<{
  id: string;
  user_id: string;
  title: string;
  slug: string;
  content: string;
  excerpt?: string | null;
  status: 'draft' | 'published' | 'archived';
  published_at?: string | null;
  created_at: string;
  updated_at: string;
}> {
  const title = overrides.title || faker.lorem.sentence(3);
  const slug = overrides.slug || faker.lorem.slug();

  return {
    id: overrides.id || uuid(),
    user_id: userId,
    title,
    slug,
    content: overrides.content || faker.lorem.paragraphs(3),
    excerpt: overrides.excerpt || (Math.random() > 0.3 ? faker.lorem.paragraph() : null),
    status: overrides.status || (Math.random() > 0.3 ? 'published' : 'draft'),
    published_at: overrides.published_at || (Math.random() > 0.3 ? new Date().toISOString() : null),
    created_at: overrides.created_at || new Date().toISOString(),
    updated_at: overrides.updated_at || new Date().toISOString(),
  };
}

/**
 * Create an OTP code object
 */
export function createOTP(
  email: string,
  overrides: Partial<{
    id: string;
    code: string;
    purpose: 'email_verify' | 'password_reset';
    expires_at: string;
    used_at: string | null;
    created_at: string;
  }> = {}
): {
  id: string;
  email: string;
  code: string;
  purpose: 'email_verify' | 'password_reset';
  expires_at: string;
  used_at: string | null;
  created_at: string;
} {
  const code = overrides.code || Math.floor(100000 + Math.random() * 900000).toString();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000); // 10 minutes

  return {
    id: overrides.id || uuid(),
    email,
    code,
    purpose: overrides.purpose || 'email_verify',
    expires_at: overrides.expires_at || expiresAt.toISOString(),
    used_at: overrides.used_at || null,
    created_at: overrides.created_at || now.toISOString(),
  };
}

/**
 * Create a refresh token object (hashed)
 */
export async function createRefreshToken(
  userId: string,
  overrides: Partial<{
    id: string;
    token_hash: string;
    expires_at: string;
    revoked_at: string | null;
    created_at: string;
  }> = {}
): Promise<{
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}> {
  const plainToken = faker.random.alphaNumeric(64);
  const { hash } = await import('bcryptjs');
  const tokenHash = await hash(plainToken, 11);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  return {
    id: overrides.id || uuid(),
    user_id: userId,
    token_hash: tokenHash,
    expires_at: overrides.expires_at || expiresAt.toISOString(),
    revoked_at: overrides.revoked_at || null,
    created_at: overrides.created_at || new Date().toISOString(),
  };
}
