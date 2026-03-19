/**
 * @vitest
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ArticleService } from '@/services/article.service';

// Mock dependencies
vi.mock('@/lib/db', () => ({
  getDb: vi.fn(() => ({
    prepare: vi.fn().mockReturnValue({
      bind: vi.fn().mockReturnValue({
        first: vi.fn(),
        run: vi.fn(),
        all: vi.fn(),
      }),
      all: vi.fn(),
    }),
  })),
}));

describe('ArticleService', () => {
  let env: any;
  let service: ArticleService;
  let mockDb: any;

  beforeEach(() => {
    vi.clearAllMocks();

    env = {
      AUTH_DB: {} as any,
      JWT_SECRET: 'test-secret',
      RATE_LIMIT_KV: {} as any,
      ALLOWED_ORIGINS: 'http://localhost:8787',
    };

    service = new ArticleService(env);

    const { getDb } = require('@/lib/db');
    mockDb = getDb(env);
  });

  describe('generateSlug', () => {
    it('should generate URL-friendly slug from title', async () => {
      // Mock that slug doesn't exist yet
      mockDb.prepare(() => ({ bind: () => ({ first: vi.fn().mockResolvedValue(null) }) }));

      const slug = await service.generateSlug('My First Article Title!');

      expect(slug).toBe('my-first-article-title');
    });

    it('should add numeric suffix for duplicate slugs', async () => {
      // First check: slug exists
      mockDb.prepare(() => ({
        bind: vi.fn().mockImplementation((query) => {
          if (query.includes('SELECT id FROM articles WHERE slug')) {
            return { first: vi.fn().mockResolvedValue({ id: 'existing-id' }) };
          }
          return { first: vi.fn().mockResolvedValue(null) };
        }),
      }));

      const slug = await service.generateSlug('Test Article');

      expect(slug).toMatch(/^test-article-\d+$/);
    });

    it('should handle special characters in title', async () => {
      mockDb.prepare(() => ({ bind: () => ({ first: vi.fn().mockResolvedValue(null) }) }));

      const slug = await service.generateSlug('Title with @#$%^&*() special chars!');

      expect(slug).toBe('title-with-special-chars');
    });
  });

  describe('createArticle', () => {
    it('should create article with correct fields', async () => {
      const userId = 'user-123';
      const title = 'New Article';
      const content = 'This is the content';

      // Mock slug generation
      vi.spyOn(service as any, 'generateSlug').mockResolvedValue('new-article');

      // Mock no existing slug conflict check (from generateSlug)
      mockDb.prepare(() => ({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(null),
        }),
      }));

      // Mock the actual INSERT
      const mockRun = vi.fn().mockResolvedValue({ changes: 1 });
      mockDb.prepare(() => ({ bind: vi.fn().mockReturnThis(), run: mockRun }));

      // Mock getArticleById for return
      const mockArticle = {
        id: 'new-article-id',
        user_id: userId,
        title,
        slug: 'new-article',
        content,
        excerpt: content.substring(0, 200),
        status: 'draft',
        published_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        author_name: null,
        author_avatar: null,
      };

      mockDb.prepare(() => ({
        bind: vi.fn().mockImplementation((query) => {
          if (query.includes('SELECT a.*, u.name')) {
            return { first: vi.fn().mockResolvedValue(mockArticle) };
          }
          return { first: vi.fn().mockResolvedValue(null) };
        }),
      }));

      const result = await service.createArticle(userId, title, content, 'draft');

      expect(result).toEqual(mockArticle);
    });
  });

  describe('getArticleById', () => {
    it('should return article with author info if published', async () => {
      const articleId = 'article-123';
      const requesterId = 'user-456';

      const mockArticle = {
        id: articleId,
        user_id: 'author-123',
        title: 'Published Article',
        slug: 'published-article',
        status: 'published',
        published_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        author_name: 'Author Name',
        author_avatar: 'http://example.com/avatar.jpg',
      };

      mockDb.prepare(() => ({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(mockArticle),
        }),
      }));

      const result = await service.getArticleById(articleId, requesterId);

      expect(result).toEqual(mockArticle);
    });

    it('should return draft article if requester is author', async () => {
      const articleId = 'article-123';
      const authorId = 'author-123';

      const mockArticle = {
        id: articleId,
        user_id: authorId,
        title: 'Draft Article',
        status: 'draft',
      };

      mockDb.prepare(() => ({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(mockArticle),
        }),
      }));

      const result = await service.getArticleById(articleId, authorId);

      expect(result).toEqual(mockArticle);
    });

    it('should return null for draft article if not author', async () => {
      const articleId = 'article-123';
      const nonAuthorId = 'other-user';

      const mockArticle = {
        id: articleId,
        user_id: 'different-author',
        status: 'draft',
      };

      mockDb.prepare(() => ({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(mockArticle),
        }),
      }));

      const result = await service.getArticleById(articleId, nonAuthorId);

      expect(result).toBeNull();
    });

    it('should return null if article not found', async () => {
      mockDb.prepare(() => ({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(null),
        }),
      }));

      const result = await service.getArticleById('non-existent', 'user-123');

      expect(result).toBeNull();
    });
  });

  describe('updateArticle', () => {
    it('should update article fields successfully', async () => {
      const articleId = 'article-123';
      const userId = 'user-123';
      const updates = { title: 'Updated Title', status: 'published' as const };

      // Mock existing article
      const mockExisting = {
        id: articleId,
        user_id: userId,
        slug: 'old-slug',
        status: 'draft',
      };

      // Mock RUN result
      const mockRun = vi.fn().mockResolvedValue({ changes: 1 });
      mockDb.prepare(() => ({ bind: vi.fn().mockReturnThis(), run: mockRun }));

      // Mock getArticleById for return
      const mockUpdated = {
        id: articleId,
        title: updates.title,
        slug: 'updated-slug',
        status: updates.status,
        published_at: new Date().toISOString(),
      };

      mockDb.prepare(() => ({
        bind: vi.fn().mockImplementation((query) => {
          if (query.includes('SELECT a.*, u.name')) {
            return { first: vi.fn().mockResolvedValue(mockUpdated) };
          }
          if (query.includes('SELECT id, user_id, slug, status')) {
            return { first: vi.fn().mockResolvedValue(mockExisting) };
          }
          return { first: vi.fn().mockResolvedValue(null) };
        }),
      }));

      // Mock generateSlug
      vi.spyOn(service as any, 'generateSlug').mockResolvedValue('updated-slug');

      const result = await service.updateArticle(articleId, userId, updates);

      expect(result.title).toBe(updates.title);
      expect(result.status).toBe(updates.status);
    });

    it('should throw error if article not found', async () => {
      mockDb.prepare(() => ({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(null),
        }),
      }));

      await expect(
        service.updateArticle('non-existent', 'user-123', { title: 'New' })
      ).rejects.toThrow('Article not found');
    });

    it('should throw error if user is not author', async () => {
      const mockExisting = {
        id: 'article-123',
        user_id: 'different-user',
        slug: 'old-slug',
        status: 'draft',
      };

      mockDb.prepare(() => ({
        bind: vi.fn().mockReturnValue({
          first: vi.fn().mockResolvedValue(mockExisting),
        }),
      }));

      await expect(
        service.updateArticle('article-123', 'user-123', { title: 'New' })
      ).rejects.toThrow('Not authorized to update this article');
    });
  });

  describe('deleteArticle', () => {
    it('should delete article and return true', async () => {
      const articleId = 'article-123';
      const userId = 'user-123';

      const mockRun = vi.fn().mockResolvedValue({ changes: 1 });
      mockDb.prepare(() => ({ bind: vi.fn().mockReturnThis(), run: mockRun }));

      const result = await service.deleteArticle(articleId, userId);

      expect(result).toBe(true);
    });

    it('should return false if article not found', async () => {
      const mockRun = vi.fn().mockResolvedValue({ changes: 0 });
      mockDb.prepare(() => ({ bind: vi.fn().mockReturnThis(), run: mockRun }));

      const result = await service.deleteArticle('non-existent', 'user-123');

      expect(result).toBe(false);
    });
  });

  describe('listPublishedArticles', () => {
    it('should return paginated list of published articles', async () => {
      const mockArticles = [
        {
          id: 'article-1',
          title: 'First Article',
          slug: 'first-article',
          excerpt: 'Excerpt 1',
          published_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          author_name: 'Author 1',
          author_avatar: null,
        },
      ];

      // Mock count query first
      mockDb.prepare(() => ({
        bind: vi.fn().mockImplementation((query) => {
          if (query.includes('COUNT(*)')) {
            return { first: vi.fn().mockResolvedValue({ total: 1 }) };
          }
          if (query.includes('SELECT a.id, a.title')) {
            return { all: vi.fn().mockResolvedValue({ results: mockArticles }) };
          }
          return { first: vi.fn().mockResolvedValue(null) };
        }),
      }));

      const result = await service.listPublishedArticles(1, 10);

      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.totalPages).toBe(1);
    });

    it('should calculate pagination correctly', async () => {
      const page = 2;
      const limit = 5;
      const total = 23;

      mockDb.prepare(() => ({
        bind: vi.fn().mockImplementation((query) => {
          if (query.includes('COUNT(*)')) {
            return { first: vi.fn().mockResolvedValue({ total }) };
          }
          return { all: vi.fn().mockResolvedValue({ results: [] }) };
        }),
      }));

      const result = await service.listPublishedArticles(page, limit);

      expect(result.total).toBe(total);
      expect(result.totalPages).toBe(Math.ceil(total / limit)); // 5
    });

    it('should return empty list when no articles', async () => {
      mockDb.prepare(() => ({
        bind: vi.fn().mockImplementation((query) => {
          if (query.includes('COUNT(*)')) {
            return { first: vi.fn().mockResolvedValue({ total: 0 }) };
          }
          return { all: vi.fn().mockResolvedValue({ results: [] }) };
        }),
      }));

      const result = await service.listPublishedArticles(1, 10);

      expect(result.items).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.totalPages).toBe(0);
    });
  });
});
