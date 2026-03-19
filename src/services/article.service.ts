/**
 * Article Service
 *
 * Handles article CRUD with permission checks.
 */

import type { AppBindings } from '@/contracts/api.contract';
import { getDb } from '@/lib/db';
import { ArticleNotAuthorError, ArticleNotFoundError } from '@/lib/errors';

interface ArticleRow {
	id: string;
	user_id: string;
	slug: string;
	status: 'draft' | 'published' | 'archived';
}

interface ArticleWithAuthorRow extends ArticleRow {
	title: string;
	content: string;
	excerpt?: string | null;
	published_at?: string | null;
	created_at: string;
	updated_at: string;
	author_name: string;
	author_avatar?: string | null;
}

interface ArticleListItemRow {
	id: string;
	title: string;
	slug: string;
	excerpt?: string | null;
	published_at?: string | null;
	created_at: string;
	author_name: string;
	author_avatar?: string | null;
}

interface ArticleCountRow {
	total: number;
}

export class ArticleService {
	private readonly env: AppBindings;
	constructor(env: AppBindings) {
		this.env = env;
	}

	private get db() {
		return getDb(this.env);
	}

	/**
	 * Generate URL-friendly slug from title, ensuring uniqueness
	 */
	async generateSlug(
		title: string,
		excludeArticleId?: string
	): Promise<string> {
		const baseSlug = title
			.toLowerCase()
			.trim()
			.replace(/[^\w\s-]/g, '') // remove non-alphanumeric except spaces and hyphens
			.replace(/[\s_-]+/g, '-') // collapse spaces/underscores/hyphens into single hyphen
			.replace(/^-+|-+$/g, ''); // trim hyphens from ends

		let slug = baseSlug;
		let counter = 1;

		// Check for existing slugs, exclude current if updating
		while (true) {
			const existing = await this.db
				.prepare('SELECT id FROM articles WHERE slug = ? AND id != ?')
				.bind(slug, excludeArticleId || '')
				.first();

			if (!existing) {
				break;
			}

			slug = `${baseSlug}-${counter++}`;
		}

		return slug;
	}

	/**
	 * Create an article (author must be authenticated)
	 */
	async createArticle(
		userId: string,
		title: string,
		content: string,
		status: 'draft' | 'published' = 'draft'
	): Promise<any> {
		const slug = await this.generateSlug(title);
		const now = new Date().toISOString();
		const id = self.crypto.randomUUID();

		// Compute excerpt (first 200 chars, strip markdown-ish)
		const excerpt =
			content.substring(0, 200).replace(/\n/g, ' ').trim() +
			(content.length > 200 ? '...' : '');

		// If published, set published_at
		const publishedAt = status === 'published' ? now : null;

		await this.db
			.prepare(
				`INSERT INTO articles (id, user_id, title, slug, content, excerpt, status, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
			)
			.bind(
				id,
				userId,
				title,
				slug,
				content,
				excerpt,
				status,
				publishedAt,
				now,
				now
			)
			.run();

		return this.getArticleById(id, userId);
	}

	/**
	 * Get a single article by ID
	 * - If published: public access
	 * - If draft/unpublished: only author can view
	 */
	async getArticleById(
		articleId: string,
		requesterUserId?: string
	): Promise<any> {
		const article = await this.db
			.prepare(
				`SELECT a.*, u.name as author_name, u.avatar_url as author_avatar
       FROM articles a
       JOIN users u ON a.user_id = u.id
       WHERE a.id = ?`
			)
			.bind(articleId)
			.first<ArticleWithAuthorRow>();

		if (!article) {
			return null;
		}

		// Access control: draft only for author
		if (article.status !== 'published' && article.user_id !== requesterUserId) {
			return null;
		}

		return article;
	}

	/**
	 * Update an article (author only)
	 */
	async updateArticle(
		articleId: string,
		userId: string,
		updates: {
			title?: string;
			content?: string;
			status?: 'draft' | 'published' | 'archived';
		}
	): Promise<any> {
		// Fetch existing
		const existing = await this.db
			.prepare('SELECT id, user_id, slug, status FROM articles WHERE id = ?')
			.bind(articleId)
			.first<ArticleRow>();

		if (!existing) {
			throw new ArticleNotFoundError();
		}

		if (existing.user_id !== userId) {
			throw new ArticleNotAuthorError();
		}

		const fields: string[] = [];
		const params: any[] = [];

		if (updates.title !== undefined) {
			fields.push('title = ?');
			params.push(updates.title);
			// regenerate slug if title changed
			const newSlug = await this.generateSlug(updates.title, articleId);
			fields.push('slug = ?');
			params.push(newSlug);
		}

		if (updates.content !== undefined) {
			fields.push('content = ?');
			params.push(updates.content);
			// Update excerpt
			const excerpt =
				updates.content.substring(0, 200).replace(/\n/g, ' ').trim() +
				(updates.content.length > 200 ? '...' : '');
			fields.push('excerpt = ?');
			params.push(excerpt);
		}

		if (updates.status !== undefined) {
			fields.push('status = ?');
			params.push(updates.status);
			// If publishing for first time, set published_at
			if (updates.status === 'published' && existing.status !== 'published') {
				fields.push('published_at = ?');
				params.push(new Date().toISOString());
			}
		}

		if (fields.length === 0) {
			return this.getArticleById(articleId, userId);
		}

		fields.push('updated_at = ?');
		params.push(new Date().toISOString());
		params.push(articleId);

		await this.db
			.prepare(`UPDATE articles SET ${fields.join(', ')} WHERE id = ?`)
			.bind(...params)
			.run();

		return this.getArticleById(articleId, userId);
	}

	/**
	 * Delete an article (author only)
	 */
	async deleteArticle(articleId: string, userId: string): Promise<boolean> {
		const result = await this.db
			.prepare('DELETE FROM articles WHERE id = ? AND user_id = ?')
			.bind(articleId, userId)
			.run();

		return result.meta.changes > 0;
	}

	/**
	 * List published articles (public, paginated)
	 */
	async listPublishedArticles(
		page = 1,
		limit = 10
	): Promise<{ items: any[]; total: number; totalPages: number }> {
		const offset = (page - 1) * limit;

		// Get total count
		const countResult = await this.db
			.prepare(
				"SELECT COUNT(*) as total FROM articles WHERE status = 'published'"
			)
			.first<ArticleCountRow>();
		const total = countResult?.total ?? 0;
		const totalPages = Math.ceil(total / limit);

		// Get items
		const items = await this.db
			.prepare(
				`SELECT a.id, a.title, a.slug, a.excerpt, a.published_at, a.created_at, u.name as author_name, u.avatar_url as author_avatar
       FROM articles a
       JOIN users u ON a.user_id = u.id
       WHERE a.status = 'published'
       ORDER BY a.published_at DESC
       LIMIT ? OFFSET ?`
			)
			.bind(limit, offset)
			.all<ArticleListItemRow>();

		return {
			items: items.results,
			total,
			totalPages,
		};
	}
}

export function createArticleService(env: AppBindings): ArticleService {
	return new ArticleService(env);
}
