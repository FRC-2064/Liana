import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { resolveAutoPreview } from '$lib/server/pathplanner';

export const GET: RequestHandler = async ({ url }) => {
  const name = url.searchParams.get('name') ?? 'default';
  const customDir = url.searchParams.get('dir') ?? '';

  const preview = await resolveAutoPreview({ name, customDir });
  return json(preview);
};
