import { MemoryNtRepository, Nt4Repository, type NtRepository } from '$lib/nt/repository.svelte';
import { createDemoSyncStatus, IS_DEMO_MODE, startDemoTelemetry } from './demo';
import {
  DEFAULT_SETTINGS,
  loadSettings,
  robotAddressForTeam,
  saveSettings,
  serverAddressFor,
  type AppSettings
} from './settings';
import type { SyncStatus } from '$lib/server/pathplanner';

export type NtRepositoryFactory = (settings: AppSettings) => NtRepository;

export function createRepository(settings: AppSettings): NtRepository {
  const address = serverAddressFor(settings);
  if (address === null) {
    return new MemoryNtRepository();
  }
  return new Nt4Repository(address);
}

export class AppController {
  private readonly _factory: NtRepositoryFactory;
  private readonly _validLayoutIds: ReadonlySet<string>;
  private readonly _defaultLayoutId: string;

  settings = $state<AppSettings>({ ...DEFAULT_SETTINGS });
  repository = $state.raw<NtRepository>(new MemoryNtRepository());
  syncStatus = $state<SyncStatus>({
    syncedAt: null,
    host: null,
    autos: [],
    paths: [],
    gifs: []
  });
  syncingPathPlanner = $state(false);
  previewRevision = $state(0);

  private _disposed = false;
  private _stopDemoTelemetry: (() => void) | null = null;

  constructor(options: {
    initialSettings?: AppSettings;
    validLayoutIds: string[];
    defaultLayoutId: string;
    repositoryFactory?: NtRepositoryFactory;
  }) {
    this._factory = options.repositoryFactory ?? createRepository;
    this._validLayoutIds = new Set(options.validLayoutIds);
    this._defaultLayoutId = options.defaultLayoutId;

    const initial = this._sanitize(options.initialSettings ?? loadSettings());
    this.settings = initial;
    this._attachRepository(this._factory(initial));
  }

  get isConnected(): boolean {
    return this.settings.mode === 'uiTest' || this.repository.isConnected;
  }

  get serverAddress(): string | null {
    return this.repository.serverAddress;
  }

  applySettings(nextSettings: AppSettings): void {
    if (this._disposed) throw new Error('AppController is disposed');
    const next = this._sanitize(nextSettings);
    const prev = this.settings;
    this.settings = next;

    if (prev.mode !== next.mode) {
      // Live hot-switch between Robot, Simulation, and UI Test
      this._stopDemo();
      this.repository.dispose();
      this._attachRepository(this._factory(next));
    } else if (
      next.mode === 'robot' &&
      prev.teamNumber !== next.teamNumber &&
      this.repository.reconnect
    ) {
      this.repository.reconnect(robotAddressForTeam(next.teamNumber));
    }

    if (prev.gifBasePath !== next.gifBasePath) {
      this.previewRevision++;
    }

    saveSettings(next);
  }

  selectLayout(layoutId: string): void {
    if (layoutId === this.settings.layoutId) return;
    this.applySettings({ ...this.settings, layoutId });
  }

  async refreshSyncStatus(): Promise<void> {
    if (IS_DEMO_MODE) {
      this.syncStatus = createDemoSyncStatus();
      return;
    }
    if (typeof fetch === 'undefined') return;
    try {
      const res = await fetch('/api/pathplanner/sync');
      if (res.ok) {
        this.syncStatus = (await res.json()) as SyncStatus;
      }
    } catch {
      // offline or SSR
    }
  }

  async syncPathPlannerFromRobot(): Promise<{ ok: boolean; error?: string; status?: SyncStatus }> {
    if (IS_DEMO_MODE) {
      this.syncingPathPlanner = true;
      try {
        const status = createDemoSyncStatus();
        this.syncStatus = status;
        this.previewRevision++;
        return { ok: true, status };
      } finally {
        this.syncingPathPlanner = false;
      }
    }
    const host =
      this.settings.mode === 'simulation'
        ? '127.0.0.1'
        : robotAddressForTeam(this.settings.teamNumber);
    this.syncingPathPlanner = true;
    try {
      const res = await fetch('/api/pathplanner/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host,
          remoteDeployDir: this.settings.remoteDeployDir
        })
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; status?: SyncStatus };
      if (!res.ok || !data.ok || !data.status) {
        return { ok: false, error: data.error ?? 'Failed to sync from robot.' };
      }
      this.syncStatus = data.status;
      this.previewRevision++;
      return { ok: true, status: data.status };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Network error during sync.'
      };
    } finally {
      this.syncingPathPlanner = false;
    }
  }

  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this._stopDemo();
    this.repository.dispose();
  }

  private _attachRepository(repo: NtRepository): void {
    this.repository = repo;
    if (IS_DEMO_MODE && repo instanceof MemoryNtRepository) {
      this._stopDemoTelemetry = startDemoTelemetry(repo);
    }
  }

  private _stopDemo(): void {
    if (this._stopDemoTelemetry) {
      this._stopDemoTelemetry();
      this._stopDemoTelemetry = null;
    }
  }

  private _sanitize(candidate: AppSettings): AppSettings {
    if (this._validLayoutIds.has(candidate.layoutId)) {
      return candidate;
    }
    return { ...candidate, layoutId: this._defaultLayoutId };
  }
}
