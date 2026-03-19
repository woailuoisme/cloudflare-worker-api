/**
 * DELETE /api/articles/:id
 *
 * Delete article (author only).
 */

import type { Context } from 'hono';
import {
	ArticleNotAuthorError,
	ArticleNotFoundError,
	ValidationError,
} from '@/lib/errors';
import { success } from '@/lib/response';
import { createArticleService } from '@/services/article.service';

export async function articleDeleteHandler(c: Context): Promise<Response> {
	const authPayload = (c.req as any).auth as { sub: string }; // guaranteed by auth middleware
	const articleId = c.req.param('id');
	if (!articleId) {
		throw new ValidationError('Article ID is required');
	}
	const service = createArticleService(c.env);

	const deleted = await service.deleteArticle(articleId, authPayload.sub);

	if (!deleted) {
		// Check if article exists to determine error type
		const exists = await service.getArticleById(articleId, authPayload.sub);
		if (!exists) {
			throw new ArticleNotFoundError();
		}
		throw new ArticleNotAuthorError();
	}

	c.res.status = 204;
	return c.json(success({}, 204, 'Article deleted successfully'));
}
