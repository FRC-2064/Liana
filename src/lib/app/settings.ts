export type LianaConnectionMode = 'robot' | 'simulation' | 'uiTest';

export interface AppSettings {
  readonly teamNumber: number;
  readonly mode: LianaConnectionMode;
  readonly gifBasePath: string;
  readonly layoutId: string;
  readonly remoteDeployDir: string;
}

export const DEFAULT_TEAM_NUMBER = 2064;
export const DEFAULT_GIF_BASE_PATH = 'static/gifs';
export const DEFAULT_LAYOUT_ID = 'reefscape-2025';
export const DEFAULT_REMOTE_DEPLOY_DIR = '/home/lvuser/deploy';

export const SETTINGS_STORAGE_KEY = 'liana_settings_v2';

const IS_DEMO_MODE = import.meta.env.VITE_DEMO === '1';

export const DEFAULT_SETTINGS: AppSettings = {
  teamNumber: DEFAULT_TEAM_NUMBER,
  mode: IS_DEMO_MODE ? 'uiTest' : 'robot',
  gifBasePath: DEFAULT_GIF_BASE_PATH,
  layoutId: DEFAULT_LAYOUT_ID,
  remoteDeployDir: DEFAULT_REMOTE_DEPLOY_DIR
};

export function isValidTeamNumber(teamNumber: number | null | undefined): teamNumber is number {
  if (typeof teamNumber !== 'number' || !Number.isInteger(teamNumber) || teamNumber <= 0) {
    return false;
  }
  return Math.floor(teamNumber / 100) <= 255 && teamNumber % 100 <= 255;
}

export function robotAddressForTeam(teamNumber: number): string {
  if (!isValidTeamNumber(teamNumber)) {
    throw new Error(`Invalid FRC team number: ${teamNumber}`);
  }
  return `10.${Math.floor(teamNumber / 100)}.${teamNumber % 100}.2`;
}

export function serverAddressFor(settings: AppSettings): string | null {
  switch (settings.mode) {
    case 'robot':
      return robotAddressForTeam(settings.teamNumber);
    case 'simulation':
      return '127.0.0.1';
    case 'uiTest':
      return null;
  }
}

export function modeLabel(mode: LianaConnectionMode): string {
  switch (mode) {
    case 'robot':
      return 'Robot';
    case 'simulation':
      return 'Simulation';
    case 'uiTest':
      return 'UI Test';
  }
}

export function parseSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const record = raw as Record<string, unknown>;

  const rawTeam = record.teamNumber;
  const parsedTeam =
    typeof rawTeam === 'number'
      ? rawTeam
      : typeof rawTeam === 'string' && /^\d+$/.test(rawTeam.trim())
        ? Number.parseInt(rawTeam.trim(), 10)
        : null;

  const rawMode = record.mode;
  const mode: LianaConnectionMode =
    rawMode === 'robot' || rawMode === 'simulation' || rawMode === 'uiTest'
      ? rawMode
      : DEFAULT_SETTINGS.mode;

  const rawGif = record.gifBasePath;
  const gifBasePath =
    typeof rawGif === 'string' && rawGif.trim().length > 0
      ? rawGif.trim()
      : DEFAULT_SETTINGS.gifBasePath;

  const rawLayout = record.layoutId;
  const layoutId =
    typeof rawLayout === 'string' && rawLayout.trim().length > 0
      ? rawLayout.trim()
      : DEFAULT_SETTINGS.layoutId;

  const rawDeploy = record.remoteDeployDir;
  const remoteDeployDir =
    typeof rawDeploy === 'string' && rawDeploy.trim().length > 0
      ? rawDeploy.trim()
      : DEFAULT_SETTINGS.remoteDeployDir;

  return {
    teamNumber: isValidTeamNumber(parsedTeam) ? parsedTeam : DEFAULT_TEAM_NUMBER,
    mode,
    gifBasePath,
    layoutId,
    remoteDeployDir
  };
}

export function loadSettings(): AppSettings {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const encoded = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!encoded) return { ...DEFAULT_SETTINGS };
    const parsed = parseSettings(JSON.parse(encoded));
    // In the static demo build, always start in interactive UI Test mode
    // (ignoring stale robot/sim settings) while still allowing manual mode switches.
    return IS_DEMO_MODE ? { ...parsed, mode: 'uiTest' } : parsed;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}
