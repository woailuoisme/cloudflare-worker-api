/**
 * GET /api/articles/:id
 *
 * Get single article (published publicly, draft only for author).
 */

import type { Context } from 'hono';
import { ArticleNotFoundError, ValidationError } from '@/lib/errors';
import { success } from '@/lib/response';
import { createArticleService } from '@/services/article.service';

export async function articleFetchHandler(c: Context): Promise<Response> {
	const articleId = c.req.param('id');
	if (!articleId) {
		throw new ValidationError('Article ID is required');
	}
	const authPayload = (c.req as any).auth;
	const userId = authPayload?.sub;

	const service = createArticleService(c.env);
	const article = await service.getArticleById(articleId, userId);

	if (!article) {
		throw new ArticleNotFoundError();
	}

	c.res.status = 200;
	return c.json(success(article, 200));
}
