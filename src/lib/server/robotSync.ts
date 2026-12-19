import fs from 'node:fs/promises';
import path from 'node:path';
import { Client as SshClient, type SFTPWrapper } from 'ssh2';
import { cacheRootDir, writeSyncStatus, type SyncStatus } from './pathplanner';

export interface RobotSyncOptions {
  host: string;
  username?: string;
  password?: string;
  remoteDeployDir?: string;
  timeoutMs?: number;
}

function sftpReaddir(sftp: SFTPWrapper, remoteDir: string): Promise<Array<{ filename: string }>> {
  return new Promise((resolve, reject) => {
    sftp.readdir(remoteDir, (err, list) => {
      if (err) reject(err);
      else resolve(list);
    });
  });
}

function sftpReadFile(sftp: SFTPWrapper, remoteFile: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    sftp.readFile(remoteFile, (err, data) => {
      if (err) reject(err);
      else resolve(data);
    });
  });
}

async function downloadDirectory(
  sftp: SFTPWrapper,
  remoteDir: string,
  localDir: string,
  allowedExts: string[]
): Promise<string[]> {
  let entries: Array<{ filename: string }>;
  try {
    entries = await sftpReaddir(sftp, remoteDir);
  } catch {
    return [];
  }

  await fs.mkdir(localDir, { recursive: true });
  const downloaded: string[] = [];

  for (const entry of entries) {
    const ext = path.extname(entry.filename).toLowerCase();
    if (!allowedExts.includes(ext)) continue;
    const safeName = path.basename(entry.filename);
    const data = await sftpReadFile(sftp, `${remoteDir}/${safeName}`);
    await fs.writeFile(path.join(localDir, safeName), data);
    downloaded.push(path.parse(safeName).name);
  }

  return downloaded.sort();
}

/**
 * Connects to a roboRIO over SFTP (`lvuser` with empty password by default)
 * and pulls `/home/lvuser/deploy/pathplanner/{autos,paths}` and optional
 * `/home/lvuser/deploy/gifs` into `.liana-cache/`.
 */
export async function syncPathPlannerFromRobot(options: RobotSyncOptions): Promise<SyncStatus> {
  const host = options.host.trim();
  if (!host) {
    throw new Error('Robot host address is required to sync PathPlanner files.');
  }

  const remoteDeployDir = (options.remoteDeployDir || '/home/lvuser/deploy').replace(/\/+$/, '');
  const username = options.username ?? 'lvuser';
  const password = options.password ?? '';
  const timeoutMs = options.timeoutMs ?? 5000;

  return new Promise<SyncStatus>((resolve, reject) => {
    const conn = new SshClient();
    let settled = false;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      try {
        conn.end();
      } catch {
        // ignore
      }
      reject(err);
    };

    conn.on('error', (err) => {
      fail(new Error(`Could not connect to robot at ${host}: ${err.message}`));
    });

    conn.on('ready', () => {
      conn.sftp(async (err, sftp) => {
        if (err) {
          fail(new Error(`SFTP session failed on ${host}: ${err.message}`));
          return;
        }

        try {
          const cacheDir = cacheRootDir();
          const autos = await downloadDirectory(
            sftp,
            `${remoteDeployDir}/pathplanner/autos`,
            path.join(cacheDir, 'pathplanner', 'autos'),
            ['.auto']
          );
          const paths = await downloadDirectory(
            sftp,
            `${remoteDeployDir}/pathplanner/paths`,
            path.join(cacheDir, 'pathplanner', 'paths'),
            ['.path']
          );
          const gifs = await downloadDirectory(
            sftp,
            `${remoteDeployDir}/gifs`,
            path.join(cacheDir, 'gifs'),
            ['.gif', '.webp', '.png', '.jpg', '.jpeg']
          );

          const status: SyncStatus = {
            syncedAt: new Date().toISOString(),
            host,
            autos,
            paths,
            gifs
          };
          await writeSyncStatus(status);

          if (!settled) {
            settled = true;
            conn.end();
            resolve(status);
          }
        } catch (syncErr) {
          fail(
            syncErr instanceof Error
              ? syncErr
              : new Error(`PathPlanner sync failed: ${String(syncErr)}`)
          );
        }
      });
    });

    conn.connect({
      host,
      port: 22,
      username,
      password,
      readyTimeout: timeoutMs,
      tryKeyboard: false
    });
  });
}
