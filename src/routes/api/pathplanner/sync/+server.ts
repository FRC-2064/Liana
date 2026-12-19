import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readSyncStatus } from '$lib/server/pathplanner';
import { syncPathPlannerFromRobot } from '$lib/server/robotSync';

export const GET: RequestHandler = async () => {
  const status = await readSyncStatus();
  return json(status);
};

export const POST: RequestHandler = async ({ request }) => {
  try {
    const body = (await request.json()) as {
      host?: string;
      remoteDeployDir?: string;
    };
    const host = body.host?.trim();
    if (!host) {
      return json({ error: 'Robot host address is required.' }, { status: 400 });
    }
    const status = await syncPathPlannerFromRobot({
      host,
      remoteDeployDir: body.remoteDeployDir
    });
    return json({ ok: true, status });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Sync failed';
    return json({ ok: false, error: message }, { status: 502 });
  }
};
