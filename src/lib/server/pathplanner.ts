import fs from 'node:fs/promises';
import path from 'node:path';

export interface FieldPoint {
  x: number;
  y: number;
}

export interface SampledPathSegment {
  name: string;
  points: FieldPoint[];
  lengthMeters: number;
}

export interface AutoTrajectory {
  autoName: string;
  fieldLengthMeters: number;
  fieldWidthMeters: number;
  segments: SampledPathSegment[];
  totalLengthMeters: number;
  missingPaths: string[];
}

export type AutoPreviewResponse =
  | {
      kind: 'media';
      source: 'local-dir' | 'robot-cache' | 'bundled' | 'fallback';
      url: string;
      label: string;
    }
  | {
      kind: 'pathplanner';
      source: 'local-pathplanner' | 'robot-cache';
      trajectory: AutoTrajectory;
    };

export interface SyncStatus {
  syncedAt: string | null;
  host: string | null;
  autos: string[];
  paths: string[];
  gifs: string[];
}

interface PathPlannerCommand {
  type?: string;
  data?: {
    pathName?: string;
    name?: string;
    commands?: PathPlannerCommand[];
  };
}

interface PathPlannerAutoJson {
  version?: string;
  command?: PathPlannerCommand;
}

interface PathPlannerWaypoint {
  anchor?: { x?: number; y?: number };
  prevControl?: { x?: number; y?: number } | null;
  nextControl?: { x?: number; y?: number } | null;
}

interface PathPlannerPathJson {
  version?: string;
  waypoints?: PathPlannerWaypoint[];
}

const DEFAULT_FIELD_LENGTH_M = 17.548;
const DEFAULT_FIELD_WIDTH_M = 8.052;
const MEDIA_EXTENSIONS = ['.gif', '.webp', '.png', '.jpg', '.jpeg'];

export function cacheRootDir(): string {
  return path.resolve(process.cwd(), '.liana-cache');
}

export function bundledGifsDir(): string {
  return path.resolve(process.cwd(), 'static', 'gifs');
}

/**
 * Extracts ordered path names referenced inside a PathPlanner `.auto` command tree.
 */
export function extractPathNamesFromAuto(autoJson: PathPlannerAutoJson): string[] {
  const names: string[] = [];

  function walk(cmd?: PathPlannerCommand): void {
    if (!cmd || typeof cmd !== 'object') return;
    if (cmd.type === 'path' && typeof cmd.data?.pathName === 'string' && cmd.data.pathName.trim()) {
      names.push(cmd.data.pathName.trim());
    }
    if (Array.isArray(cmd.data?.commands)) {
      for (const child of cmd.data.commands) {
        walk(child);
      }
    }
  }

  walk(autoJson.command);
  return names;
}

/**
 * Samples a PathPlanner `.path` cubic Bézier waypoint sequence into smooth field points.
 */
export function samplePathPlannerPath(
  name: string,
  pathJson: PathPlannerPathJson,
  samplesPerSegment = 24
): SampledPathSegment {
  const waypoints = (pathJson.waypoints ?? []).filter(
    (wp): wp is PathPlannerWaypoint & { anchor: { x: number; y: number } } =>
      typeof wp?.anchor?.x === 'number' && typeof wp?.anchor?.y === 'number'
  );

  if (waypoints.length === 0) {
    return { name, points: [], lengthMeters: 0 };
  }

  if (waypoints.length === 1) {
    return {
      name,
      points: [{ x: waypoints[0].anchor.x, y: waypoints[0].anchor.y }],
      lengthMeters: 0
    };
  }

  const points: FieldPoint[] = [];

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const p0: FieldPoint = { x: a.anchor.x, y: a.anchor.y };
    const p3: FieldPoint = { x: b.anchor.x, y: b.anchor.y };
    const p1: FieldPoint =
      typeof a.nextControl?.x === 'number' && typeof a.nextControl?.y === 'number'
        ? { x: a.nextControl.x, y: a.nextControl.y }
        : { x: p0.x + (p3.x - p0.x) / 3, y: p0.y + (p3.y - p0.y) / 3 };
    const p2: FieldPoint =
      typeof b.prevControl?.x === 'number' && typeof b.prevControl?.y === 'number'
        ? { x: b.prevControl.x, y: b.prevControl.y }
        : { x: p0.x + ((p3.x - p0.x) * 2) / 3, y: p0.y + ((p3.y - p0.y) * 2) / 3 };

    const startStep = i === 0 ? 0 : 1;
    for (let step = startStep; step <= samplesPerSegment; step++) {
      const t = step / samplesPerSegment;
      const mt = 1 - t;
      const x =
        mt * mt * mt * p0.x +
        3 * mt * mt * t * p1.x +
        3 * mt * t * t * p2.x +
        t * t * t * p3.x;
      const y =
        mt * mt * mt * p0.y +
        3 * mt * mt * t * p1.y +
        3 * mt * t * t * p2.y +
        t * t * t * p3.y;
      points.push({ x, y });
    }
  }

  let lengthMeters = 0;
  for (let i = 1; i < points.length; i++) {
    lengthMeters += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }

  return { name, points, lengthMeters };
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(targetPath);
    return stat.isFile();
  } catch {
    return false;
  }
}

async function dirExists(targetPath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(targetPath);
    return stat.isDirectory();
  } catch {
    return false;
  }
}

function sanitizeAutoName(name: string): string {
  // Strip path separators so user/NT values can never traverse outside target dirs
  return name.replace(/[\\/]/g, '').trim();
}

async function findMediaInDir(dir: string, autoName: string): Promise<string | null> {
  const safe = sanitizeAutoName(autoName);
  if (!safe) return null;

  for (const ext of MEDIA_EXTENSIONS) {
    const candidate = `${safe}${ext}`;
    if (await fileExists(path.join(dir, candidate))) {
      return candidate;
    }
  }

  // Case-insensitive match for Windows/Linux parity
  try {
    const entries = await fs.readdir(dir);
    const lowerTarget = safe.toLowerCase();
    for (const entry of entries) {
      const parsed = path.parse(entry);
      if (
        parsed.name.toLowerCase() === lowerTarget &&
        MEDIA_EXTENSIONS.includes(parsed.ext.toLowerCase())
      ) {
        return entry;
      }
    }
  } catch {
    // directory not readable
  }
  return null;
}

async function resolvePathPlannerRoot(baseDir: string): Promise<string | null> {
  const candidates = [
    baseDir,
    path.join(baseDir, 'pathplanner'),
    path.join(baseDir, 'deploy', 'pathplanner'),
    path.join(baseDir, 'src', 'main', 'deploy', 'pathplanner')
  ];

  for (const candidate of candidates) {
    if (
      (await dirExists(path.join(candidate, 'autos'))) ||
      (await dirExists(path.join(candidate, 'paths')))
    ) {
      return candidate;
    }
  }
  return null;
}

async function loadTrajectoryFromPathPlannerDir(
  ppRoot: string,
  autoName: string
): Promise<AutoTrajectory | null> {
  const safe = sanitizeAutoName(autoName);
  if (!safe) return null;

  const autosDir = path.join(ppRoot, 'autos');
  const pathsDir = path.join(ppRoot, 'paths');

  let pathNames: string[] = [];
  const autoFile = path.join(autosDir, `${safe}.auto`);

  if (await fileExists(autoFile)) {
    const raw = await fs.readFile(autoFile, 'utf8');
    const parsed = JSON.parse(raw) as PathPlannerAutoJson;
    pathNames = extractPathNamesFromAuto(parsed);
  } else {
    // Also support single-path preview if the auto name matches a `.path` file
    const directPath = path.join(pathsDir, `${safe}.path`);
    if (await fileExists(directPath)) {
      pathNames = [safe];
    } else {
      return null;
    }
  }

  const segments: SampledPathSegment[] = [];
  const missingPaths: string[] = [];
  let maxX = DEFAULT_FIELD_LENGTH_M;
  let maxY = DEFAULT_FIELD_WIDTH_M;

  for (const pathName of pathNames) {
    const safePathName = sanitizeAutoName(pathName);
    const pathFile = path.join(pathsDir, `${safePathName}.path`);
    if (!(await fileExists(pathFile))) {
      missingPaths.push(pathName);
      continue;
    }
    try {
      const raw = await fs.readFile(pathFile, 'utf8');
      const parsed = JSON.parse(raw) as PathPlannerPathJson;
      const sampled = samplePathPlannerPath(pathName, parsed);
      for (const pt of sampled.points) {
        if (pt.x > maxX) maxX = Math.ceil(pt.x + 0.5);
        if (pt.y > maxY) maxY = Math.ceil(pt.y + 0.5);
      }
      segments.push(sampled);
    } catch {
      missingPaths.push(pathName);
    }
  }

  if (segments.length === 0 && missingPaths.length === 0) {
    return null;
  }

  const totalLengthMeters = segments.reduce((sum, seg) => sum + seg.lengthMeters, 0);

  return {
    autoName: safe,
    fieldLengthMeters: maxX,
    fieldWidthMeters: maxY,
    segments,
    totalLengthMeters,
    missingPaths
  };
}

export async function resolveAutoPreview(options: {
  name: string;
  customDir?: string;
}): Promise<AutoPreviewResponse> {
  const autoName = sanitizeAutoName(options.name || 'default');
  const customDir = options.customDir?.trim() || '';

  // 1. Custom local directory (GIF/media first, then PathPlanner folder)
  if (customDir && customDir !== 'assets/gifs' && customDir !== 'static/gifs') {
    const resolvedDir = path.resolve(customDir);
    if (await dirExists(resolvedDir)) {
      const mediaFile = await findMediaInDir(resolvedDir, autoName);
      if (mediaFile) {
        return {
          kind: 'media',
          source: 'local-dir',
          url: `/api/auto-media?scope=custom&dir=${encodeURIComponent(resolvedDir)}&file=${encodeURIComponent(mediaFile)}`,
          label: mediaFile
        };
      }

      const ppRoot = await resolvePathPlannerRoot(resolvedDir);
      if (ppRoot) {
        const trajectory = await loadTrajectoryFromPathPlannerDir(ppRoot, autoName);
        if (trajectory) {
          return {
            kind: 'pathplanner',
            source: 'local-pathplanner',
            trajectory
          };
        }
      }
    }
  }

  // 2. Robot-synced cache (GIFs or PathPlanner deploy pulled from roboRIO)
  const cacheDir = cacheRootDir();
  const cachedGifsDir = path.join(cacheDir, 'gifs');
  if (await dirExists(cachedGifsDir)) {
    const cachedMedia = await findMediaInDir(cachedGifsDir, autoName);
    if (cachedMedia) {
      return {
        kind: 'media',
        source: 'robot-cache',
        url: `/api/auto-media?scope=cache&file=${encodeURIComponent(cachedMedia)}`,
        label: cachedMedia
      };
    }
  }

  const cachedPpDir = path.join(cacheDir, 'pathplanner');
  if (await dirExists(cachedPpDir)) {
    const trajectory = await loadTrajectoryFromPathPlannerDir(cachedPpDir, autoName);
    if (trajectory) {
      return {
        kind: 'pathplanner',
        source: 'robot-cache',
        trajectory
      };
    }
  }

  // 3. Bundled static/gifs
  const bundledDir = bundledGifsDir();
  const bundledMatch = await findMediaInDir(bundledDir, autoName);
  if (bundledMatch) {
    return {
      kind: 'media',
      source: 'bundled',
      url: `/gifs/${encodeURIComponent(bundledMatch)}`,
      label: bundledMatch
    };
  }

  // 4. Default bundled fallback
  return {
    kind: 'media',
    source: 'fallback',
    url: '/gifs/default.gif',
    label: 'default.gif'
  };
}

export async function readSyncStatus(): Promise<SyncStatus> {
  const metaPath = path.join(cacheRootDir(), 'sync-meta.json');
  try {
    const raw = await fs.readFile(metaPath, 'utf8');
    return JSON.parse(raw) as SyncStatus;
  } catch {
    return {
      syncedAt: null,
      host: null,
      autos: [],
      paths: [],
      gifs: []
    };
  }
}

export async function writeSyncStatus(status: SyncStatus): Promise<void> {
  await fs.mkdir(cacheRootDir(), { recursive: true });
  await fs.writeFile(path.join(cacheRootDir(), 'sync-meta.json'), JSON.stringify(status, null, 2));
}
