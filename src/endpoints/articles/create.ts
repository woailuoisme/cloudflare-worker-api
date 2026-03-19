/**
 * POST /api/articles
 *
 * Create a new article (authenticated user only).
 */

import type { Context } from 'hono';
import { z } from 'zod';
import type { AppBindings } from '@/contracts/api.contract';
import { created } from '@/lib/response';
import { createArticleService } from '@/services/article.service';

// Should be defined in contracts, but reusing a simple schema for now
const CreateArticleSchema = z.object({
	title: z.string().max(200),
	content: z.string().min(1).max(100000),
	status: z.enum(['draft', 'published']).optional().default('draft'),
});

export async function articleCreateHandler(c: Context): Promise<Response> {
	const authPayload = (c.req as any).auth as { sub: string }; // guaranteed by auth middleware
	const validated = (c as any).validated as z.infer<typeof CreateArticleSchema>;
	const env = c.env as AppBindings;
	const service = createArticleService(env);

	const article = await service.createArticle(
		authPayload.sub,
		validated.title,
		validated.content,
		validated.status
	);

	c.status(201);
	return c.json(created(article, 'Article created successfully'));
}
