import fs from 'node:fs/promises';
import path from 'node:path';
import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { cacheRootDir } from '$lib/server/pathplanner';

const MIME_BY_EXT: Record<string, string> = {
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg'
};

export const GET: RequestHandler = async ({ url }) => {
  const scope = url.searchParams.get('scope');
  const fileName = path.basename(url.searchParams.get('file') ?? '');
  const ext = path.extname(fileName).toLowerCase();
  const contentType = MIME_BY_EXT[ext];

  if (!fileName || !contentType) {
    throw error(400, 'Invalid or unsupported media file.');
  }

  let baseDir: string;
  if (scope === 'cache') {
    baseDir = path.join(cacheRootDir(), 'gifs');
  } else if (scope === 'custom') {
    const dirParam = url.searchParams.get('dir')?.trim() ?? '';
    if (!dirParam) throw error(400, 'Missing directory parameter.');
    baseDir = path.resolve(dirParam);
  } else {
    throw error(400, 'Invalid media scope.');
  }

  const targetPath = path.resolve(baseDir, fileName);
  if (!targetPath.startsWith(baseDir + path.sep)) {
    throw error(403, 'Path traversal denied.');
  }

  try {
    const buffer = await fs.readFile(targetPath);
    return new Response(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache'
      }
    });
  } catch {
    throw error(404, 'Media file not found.');
  }
};
