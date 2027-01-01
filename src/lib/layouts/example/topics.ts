import type { NtTopic } from '$lib/nt/types';
import { ExampleValues } from './values';

export const ExampleTopics = {
  matchTime: {
    path: 'Example/MatchTime',
    type: 'double',
    testValue: 135
  } satisfies NtTopic<'double'>,
  robotReady: {
    path: 'Example/RobotReady',
    type: 'boolean',
    testValue: true
  } satisfies NtTopic<'boolean'>,
  hasGamePiece: {
    path: 'Example/HasGamePiece',
    type: 'boolean',
    testValue: false
  } satisfies NtTopic<'boolean'>,
  mechanismEnabled: {
    path: 'Example/MechanismEnabled',
    type: 'boolean',
    testValue: false
  } satisfies NtTopic<'boolean'>,
  momentary: {
    path: 'Example/Momentary',
    type: 'boolean',
    testValue: false
  } satisfies NtTopic<'boolean'>,
  shotOffset: {
    path: 'Example/ShotOffset',
    type: 'double',
    testValue: ExampleValues.offsetDefault
  } satisfies NtTopic<'double'>,
  scoringTarget: {
    path: 'Example/ScoringTarget',
    type: 'string',
    testValue: ExampleValues.targetCenter
  } satisfies NtTopic<'string'>,
  intakeMode: {
    path: 'Example/IntakeMode',
    type: 'string',
    testValue: ExampleValues.intakeOff
  } satisfies NtTopic<'string'>
} as const;
