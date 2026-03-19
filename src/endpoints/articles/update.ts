/**
 * PUT /api/articles/:id
 *
 * Update article (author only).
 */

import type { Context } from 'hono';
import { z } from 'zod';
import { ValidationError } from '@/lib/errors';
import { success } from '@/lib/response';
import { createArticleService } from '@/services/article.service';

const UpdateSchema = z.object({
	title: z.string().max(200).optional(),
	content: z.string().min(1).max(100000).optional(),
	status: z.enum(['draft', 'published', 'archived']).optional(),
});

export async function articleUpdateHandler(c: Context): Promise<Response> {
	const authPayload = (c.req as any).auth as { sub: string }; // guaranteed by auth middleware
	const articleId = c.req.param('id');
	if (!articleId) {
		throw new ValidationError('Article ID is required');
	}
	const validated = (c as any).validated as z.infer<typeof UpdateSchema>;
	const service = createArticleService(c.env);

	const article = await service.updateArticle(
		articleId,
		authPayload.sub,
		validated
	);
	c.res.status = 200;
	return c.json(success(article, 200, 'Article updated successfully'));
}
