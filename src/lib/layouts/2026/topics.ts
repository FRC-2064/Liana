import type { NtTopic } from '$lib/nt/types';
import { PrototypeValues } from './values';

export const PrototypeTopics = {
  gameTime: {
    path: 'Robot/GameTime',
    type: 'double',
    testValue: 135
  } satisfies NtTopic<'double'>,
  atPosition: {
    path: 'Robot/AtPosition',
    type: 'boolean',
    testValue: false
  } satisfies NtTopic<'boolean'>,
  hopperFull: {
    path: 'Robot/HopperFull',
    type: 'boolean',
    testValue: false
  } satisfies NtTopic<'boolean'>,
  availableAutos: {
    path: 'Robot/Autos',
    type: 'string[]',
    testValue: [...PrototypeValues.autoList]
  } satisfies NtTopic<'string[]'>,
  selectedAuto: {
    path: 'SelectedAuto',
    type: 'string',
    testValue: 'pathplanner'
  } satisfies NtTopic<'string'>,
  hoodAngle: {
    path: 'Robot/HoodAngle',
    type: 'double',
    testValue: 0
  } satisfies NtTopic<'double'>,
  flywheelRpm: {
    path: 'Robot/FlywheelRPM',
    type: 'double',
    testValue: 0
  } satisfies NtTopic<'double'>,
  turretAngle: {
    path: 'Robot/TurretAngle',
    type: 'double',
    testValue: 0
  } satisfies NtTopic<'double'>
} as const;
