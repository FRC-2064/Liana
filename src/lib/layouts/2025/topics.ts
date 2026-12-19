import type { NtTopic } from '$lib/nt/types';
import { ReefscapeValues } from './values';

export const ReefscapeTopics = {
  gameTime: {
    path: '/Robot/GameTime',
    type: 'double',
    testValue: 135
  } satisfies NtTopic<'double'>,
  hasCoral: {
    path: '/Robot/HasCoral',
    type: 'boolean',
    testValue: false
  } satisfies NtTopic<'boolean'>,
  clamped: {
    path: '/Robot/Clamped',
    type: 'boolean',
    testValue: false
  } satisfies NtTopic<'boolean'>,
  availableAutos: {
    path: 'Robot/Autos',
    type: 'string[]',
    testValue: [...ReefscapeValues.autoList]
  } satisfies NtTopic<'string[]'>,
  selectedAuto: {
    path: 'SelectedAuto',
    type: 'string',
    testValue: 'Left Start'
  } satisfies NtTopic<'string'>,
  cage: {
    path: 'Barge/Cage',
    type: 'string',
    testValue: 'LEFT'
  } satisfies NtTopic<'string'>,
  feeder: {
    path: 'Feeder',
    type: 'string',
    testValue: 'LEFT'
  } satisfies NtTopic<'string'>,
  reefLevel: {
    path: 'Reef/Level',
    type: 'int',
    testValue: 3
  } satisfies NtTopic<'int'>,
  scoreLocation: {
    path: 'ScoreLocation',
    type: 'string',
    testValue: 'REEF'
  } satisfies NtTopic<'string'>,
  reefLocation: {
    path: 'Reef/Location',
    type: 'string',
    testValue: 'L'
  } satisfies NtTopic<'string'>
} as const;
