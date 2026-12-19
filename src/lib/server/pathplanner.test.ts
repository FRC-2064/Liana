import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  extractPathNamesFromAuto,
  resolveAutoPreview,
  samplePathPlannerPath
} from './pathplanner';

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe('PathPlanner parsing and preview resolution', () => {
  it('extracts ordered path names from nested .auto command trees', () => {
    const names = extractPathNamesFromAuto({
      version: '2025.0',
      command: {
        type: 'sequential',
        data: {
          commands: [
            { type: 'path', data: { pathName: 'Start To Reef' } },
            {
              type: 'parallel',
              data: {
                commands: [
                  { type: 'named', data: { name: 'ScoreL4' } },
                  { type: 'path', data: { pathName: 'Reef To Source' } }
                ]
              }
            }
          ]
        }
      }
    });

    expect(names).toEqual(['Start To Reef', 'Reef To Source']);
  });

  it('samples cubic Bezier waypoints and computes arc length', () => {
    const segment = samplePathPlannerPath(
      'Straight',
      {
        waypoints: [
          { anchor: { x: 1, y: 2 }, prevControl: null, nextControl: { x: 2, y: 2 } },
          { anchor: { x: 4, y: 2 }, prevControl: { x: 3, y: 2 }, nextControl: null }
        ]
      },
      10
    );

    expect(segment.points.length).toBe(11);
    expect(segment.points[0]).toEqual({ x: 1, y: 2 });
    expect(segment.points[segment.points.length - 1]).toEqual({ x: 4, y: 2 });
    expect(segment.lengthMeters).toBeCloseTo(3, 3);
  });

  it('resolves PathPlanner .auto and .path files from a local deploy directory', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'liana-pp-'));
    tempDirs.push(tmp);

    const ppRoot = path.join(tmp, 'src', 'main', 'deploy', 'pathplanner');
    await fs.mkdir(path.join(ppRoot, 'autos'), { recursive: true });
    await fs.mkdir(path.join(ppRoot, 'paths'), { recursive: true });

    await fs.writeFile(
      path.join(ppRoot, 'autos', 'Center Score.auto'),
      JSON.stringify({
        version: '2025.0',
        command: {
          type: 'sequential',
          data: { commands: [{ type: 'path', data: { pathName: 'Leg1' } }] }
        }
      })
    );

    await fs.writeFile(
      path.join(ppRoot, 'paths', 'Leg1.path'),
      JSON.stringify({
        version: '2025.0',
        waypoints: [
          { anchor: { x: 7.2, y: 4.0 }, prevControl: null, nextControl: { x: 6.5, y: 4.0 } },
          { anchor: { x: 5.8, y: 4.0 }, prevControl: { x: 6.1, y: 4.0 }, nextControl: null }
        ]
      })
    );

    const preview = await resolveAutoPreview({ name: 'Center Score', customDir: tmp });
    expect(preview.kind).toBe('pathplanner');
    if (preview.kind === 'pathplanner') {
      expect(preview.source).toBe('local-pathplanner');
      expect(preview.trajectory.segments).toHaveLength(1);
      expect(preview.trajectory.totalLengthMeters).toBeCloseTo(1.4, 2);
    }
  });

  it('falls back to bundled GIFs when no local PathPlanner or custom file matches', async () => {
    const matched = await resolveAutoPreview({ name: 'Left Straight' });
    expect(matched).toEqual({
      kind: 'media',
      source: 'bundled',
      url: '/gifs/Left%20Straight.gif',
      label: 'Left Straight.gif'
    });

    const fallback = await resolveAutoPreview({ name: 'Does Not Exist' });
    expect(fallback).toEqual({
      kind: 'media',
      source: 'fallback',
      url: '/gifs/default.gif',
      label: 'default.gif'
    });
  });
});
