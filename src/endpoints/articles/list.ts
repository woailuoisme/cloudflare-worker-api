/**
 * GET /api/articles
 *
 * Public list of published articles, paginated.
 * Query params: page (default 1), limit (default 10)
 */

import type { Context } from 'hono';
import { z } from 'zod';
import { paginated } from '@/lib/response';
import { createArticleService } from '@/services/article.service';

const QuerySchema = z.object({
	page: z.coerce.number().int().positive().optional().default(1),
	limit: z.coerce.number().int().positive().optional().default(10),
});

export async function articlesListHandler(c: Context): Promise<Response> {
	const query = c.req.query();
	const parsed = QuerySchema.parse(query);
	const service = createArticleService(c.env);

	const result = await service.listPublishedArticles(parsed.page, parsed.limit);

	c.res.status = 200;
	return c.json(
		paginated(result.items, parsed.page, parsed.limit, result.total)
	);
}
