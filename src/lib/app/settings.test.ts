import { describe, expect, it } from 'vitest';
import { AppController } from './controller.svelte';
import {
  DEFAULT_SETTINGS,
  isValidTeamNumber,
  parseSettings,
  robotAddressForTeam,
  serverAddressFor
} from './settings';
import { MemoryNtRepository } from '$lib/nt/repository.svelte';

describe('AppSettings', () => {
  it('validates FRC team numbers and computes 10.TE.AM.2 addresses', () => {
    expect(isValidTeamNumber(2064)).toBe(true);
    expect(isValidTeamNumber(1)).toBe(true);
    expect(isValidTeamNumber(25599)).toBe(true);
    expect(isValidTeamNumber(0)).toBe(false);
    expect(isValidTeamNumber(-5)).toBe(false);
    expect(isValidTeamNumber(25600)).toBe(false);

    expect(robotAddressForTeam(2064)).toBe('10.20.64.2');
    expect(robotAddressForTeam(254)).toBe('10.2.54.2');
    expect(robotAddressForTeam(7)).toBe('10.0.7.2');
  });

  it('derives server addresses by connection mode', () => {
    expect(serverAddressFor({ ...DEFAULT_SETTINGS, mode: 'robot', teamNumber: 2064 })).toBe(
      '10.20.64.2'
    );
    expect(serverAddressFor({ ...DEFAULT_SETTINGS, mode: 'simulation' })).toBe('127.0.0.1');
    expect(serverAddressFor({ ...DEFAULT_SETTINGS, mode: 'uiTest' })).toBeNull();
  });

  it('falls back to defaults on invalid serialized settings', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(
      parseSettings({ teamNumber: '99999', mode: 'bogus', gifBasePath: '  ', layoutId: '' })
    ).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ teamNumber: '1234', mode: 'uiTest', layoutId: 'example' })).toMatchObject(
      {
        teamNumber: 1234,
        mode: 'uiTest',
        layoutId: 'example'
      }
    );
  });
});

describe('AppController', () => {
  it('sanitizes unknown layout IDs and hot-swaps repositories on mode change', () => {
    let createdCount = 0;
    const controller = new AppController({
      initialSettings: { ...DEFAULT_SETTINGS, mode: 'uiTest', layoutId: 'unknown-layout' },
      validLayoutIds: ['reefscape-2025', 'prototype-2026', 'example'],
      defaultLayoutId: 'reefscape-2025',
      repositoryFactory: () => {
        createdCount++;
        return new MemoryNtRepository();
      }
    });

    expect(controller.settings.layoutId).toBe('reefscape-2025');
    expect(createdCount).toBe(1);

    const firstRepo = controller.repository;
    controller.applySettings({ ...controller.settings, mode: 'simulation' });
    expect(createdCount).toBe(2);
    expect(controller.repository).not.toBe(firstRepo);

    controller.selectLayout('prototype-2026');
    expect(controller.settings.layoutId).toBe('prototype-2026');
    expect(createdCount).toBe(2);

    // Changing team number outside robot mode does not recreate the repository
    controller.applySettings({ ...controller.settings, teamNumber: 1234 });
    expect(createdCount).toBe(2);

    controller.dispose();
  });

  it('recreates the repository as a new session when team number changes in robot mode', () => {
    const createdTeams: number[] = [];
    const disposedRepos: MemoryNtRepository[] = [];

    const controller = new AppController({
      initialSettings: { ...DEFAULT_SETTINGS, mode: 'robot', teamNumber: 2064 },
      validLayoutIds: ['reefscape-2025', 'prototype-2026'],
      defaultLayoutId: 'reefscape-2025',
      repositoryFactory: (settings) => {
        createdTeams.push(settings.teamNumber);
        const repo = new MemoryNtRepository();
        const origDispose = repo.dispose.bind(repo);
        repo.dispose = () => {
          disposedRepos.push(repo);
          origDispose();
        };
        return repo;
      }
    });

    expect(createdTeams).toEqual([2064]);
    const firstRepo = controller.repository;

    // Non-team settings changes in robot mode keep the existing repository
    controller.applySettings({ ...controller.settings, gifBasePath: 'custom/gifs' });
    expect(controller.repository).toBe(firstRepo);
    expect(createdTeams).toEqual([2064]);
    expect(disposedRepos).toHaveLength(0);

    // Changing team number in robot mode disposes the old repository and creates a new one
    controller.applySettings({ ...controller.settings, teamNumber: 1234 });
    expect(controller.repository).not.toBe(firstRepo);
    expect(createdTeams).toEqual([2064, 1234]);
    expect(disposedRepos).toEqual([firstRepo]);

    controller.dispose();
  });
});
