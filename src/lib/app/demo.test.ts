import { describe, expect, it } from 'vitest';
import { ReefscapeTopics } from '$lib/layouts/2025/topics';
import { PrototypeTopics } from '$lib/layouts/2026/topics';
import { ExampleTopics } from '$lib/layouts/example/topics';
import { MemoryNtRepository } from '$lib/nt/repository.svelte';
import { createDemoSyncStatus, getDemoAutoPreview, startDemoTelemetry } from './demo';

describe('Static demo telemetry and stubs', () => {
  it('seeds all layout and robot telemetry topics cleanly without type or interval conflicts', () => {
    const repo = new MemoryNtRepository();
    const stop = startDemoTelemetry(repo);

    try {
      expect(repo.entry(ReefscapeTopics.gameTime).current.value).toBe(118);
      expect(repo.entry(ReefscapeTopics.hasCoral).current.value).toBe(true);
      expect(repo.entry(ReefscapeTopics.selectedAuto).current.value).toBe('Left Start');
      expect(repo.entry(ReefscapeTopics.availableAutos).current.value).toEqual([
        'Left Start',
        'Center Start',
        'Right Start',
        'Buddy Save'
      ]);

      expect(repo.entry(PrototypeTopics.atPosition).current.value).toBe(true);
      expect(repo.entry(PrototypeTopics.flywheelRpm).current.value).toBe(4200);
      expect(repo.entry(PrototypeTopics.hoodAngle).current.value).toBe(18.5);

      expect(repo.entry(ExampleTopics.robotReady).current.value).toBe(true);
      expect(repo.entry(ExampleTopics.shotOffset).current.value).toBe(1.5);

      const paths = repo.entries.map((e) => e.path);
      expect(paths).toContain('Liana/Robot/BatteryVoltage');
      expect(paths).toContain('Liana/Robot/Alliance');
      expect(paths).toContain('Liana/Robot/MatchPhase');
      expect(paths).toContain('Liana/Subsystems/ElevatorState');
    } finally {
      stop();
      repo.dispose();
    }
  });

  it('returns valid PathPlanner sync status and auto trajectory previews', () => {
    const status = createDemoSyncStatus();
    expect(status.syncedAt).toBeTruthy();
    expect(status.autos.length).toBeGreaterThanOrEqual(4);
    expect(status.paths.length).toBeGreaterThanOrEqual(4);

    for (const autoName of status.autos) {
      const preview = getDemoAutoPreview(autoName);
      expect(preview.kind).toBe('pathplanner');
      if (preview.kind === 'pathplanner') {
        expect(preview.trajectory.autoName).toBe(autoName);
        expect(preview.trajectory.segments.length).toBeGreaterThan(0);
        expect(preview.trajectory.totalLengthMeters).toBeGreaterThan(0);
      }
    }
  });
});
