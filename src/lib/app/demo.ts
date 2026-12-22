import { ReefscapeTopics } from '$lib/layouts/2025/topics';
import { PrototypeTopics } from '$lib/layouts/2026/topics';
import { ExampleTopics } from '$lib/layouts/example/topics';
import type { MemoryNtRepository } from '$lib/nt/repository.svelte';
import type { NtTopic } from '$lib/nt/types';
import type {
  AutoPreviewResponse,
  AutoTrajectory,
  FieldPoint,
  SampledPathSegment,
  SyncStatus
} from '$lib/server/pathplanner';

export const IS_DEMO_MODE = import.meta.env.VITE_DEMO === '1';

const DEMO_TELEMETRY_TOPICS = {
  batteryVoltage: {
    path: 'Robot/BatteryVoltage',
    type: 'double',
    testValue: 12.64
  } satisfies NtTopic<'double'>,
  alliance: {
    path: 'Robot/Alliance',
    type: 'string',
    testValue: 'Blue'
  } satisfies NtTopic<'string'>,
  matchPhase: {
    path: 'Robot/MatchPhase',
    type: 'string',
    testValue: 'Teleop'
  } satisfies NtTopic<'string'>,
  driveMode: {
    path: 'Robot/DriveMode',
    type: 'string',
    testValue: 'Field-Oriented'
  } satisfies NtTopic<'string'>,
  visionTargets: {
    path: 'Robot/VisionTargets',
    type: 'int',
    testValue: 2
  } satisfies NtTopic<'int'>,
  elevatorState: {
    path: 'Subsystems/ElevatorState',
    type: 'string',
    testValue: 'L3_READY'
  } satisfies NtTopic<'string'>,
  intakeState: {
    path: 'Subsystems/IntakeState',
    type: 'string',
    testValue: 'HOLDING_CORAL'
  } satisfies NtTopic<'string'>,
  climbState: {
    path: 'Subsystems/ClimbState',
    type: 'string',
    testValue: 'STOWED'
  } satisfies NtTopic<'string'>
} as const;

const DEMO_AUTO_NAMES = ['Left Start', 'Center Start', 'Right Start', 'Buddy Save'];

const DEMO_PATH_NAMES = [
  'Left Start to Reef J',
  'Reef J to Left Feeder',
  'Left Feeder to Reef K',
  'Center Start to Reef G',
  'Reef G to Barge Clear',
  'Right Start to Reef E',
  'Reef E to Right Feeder',
  'Right Feeder to Reef D',
  'Buddy Push',
  'Reef H Score'
];

export function createDemoSyncStatus(): SyncStatus {
  return {
    syncedAt: new Date().toISOString(),
    host: '10.20.64.2 (demo)',
    autos: [...DEMO_AUTO_NAMES],
    paths: [...DEMO_PATH_NAMES],
    gifs: []
  };
}

/**
 * Seeds a MemoryNtRepository with realistic FRC Team 2064 telemetry matching
 * every layout topic contract and returns a cleanup callback for the gentle
 * background simulation loop (only active in browser contexts).
 */
export function startDemoTelemetry(repo: MemoryNtRepository): () => void {
  // Reefscape 2025 topics (also supplies shared Robot/GameTime, Robot/Autos, SelectedAuto)
  const gameTime = repo.entry(ReefscapeTopics.gameTime);
  const hasCoral = repo.entry(ReefscapeTopics.hasCoral);
  const clamped = repo.entry(ReefscapeTopics.clamped);
  const availableAutos = repo.entry(ReefscapeTopics.availableAutos);
  const selectedAuto = repo.entry(ReefscapeTopics.selectedAuto);
  const cage = repo.entry(ReefscapeTopics.cage);
  const feeder = repo.entry(ReefscapeTopics.feeder);
  const reefLevel = repo.entry(ReefscapeTopics.reefLevel);
  const scoreLocation = repo.entry(ReefscapeTopics.scoreLocation);
  const reefLocation = repo.entry(ReefscapeTopics.reefLocation);

  gameTime.set(118);
  hasCoral.set(true);
  clamped.set(true);
  availableAutos.set([...DEMO_AUTO_NAMES]);
  selectedAuto.set('Left Start');
  cage.set('CENTER');
  feeder.set('LEFT');
  reefLevel.set(3);
  scoreLocation.set('REEF');
  reefLocation.set('E');

  // Prototype 2026 topics
  const atPosition = repo.entry(PrototypeTopics.atPosition);
  const hopperFull = repo.entry(PrototypeTopics.hopperFull);
  const hoodAngle = repo.entry(PrototypeTopics.hoodAngle);
  const flywheelRpm = repo.entry(PrototypeTopics.flywheelRpm);
  const turretAngle = repo.entry(PrototypeTopics.turretAngle);

  atPosition.set(true);
  hopperFull.set(true);
  hoodAngle.set(18.5);
  flywheelRpm.set(4200);
  turretAngle.set(-15);

  // Student example topics
  const exampleMatchTime = repo.entry(ExampleTopics.matchTime);
  const robotReady = repo.entry(ExampleTopics.robotReady);
  const hasGamePiece = repo.entry(ExampleTopics.hasGamePiece);
  const mechanismEnabled = repo.entry(ExampleTopics.mechanismEnabled);
  const shotOffset = repo.entry(ExampleTopics.shotOffset);
  const scoringTarget = repo.entry(ExampleTopics.scoringTarget);
  const intakeMode = repo.entry(ExampleTopics.intakeMode);

  exampleMatchTime.set(118);
  robotReady.set(true);
  hasGamePiece.set(true);
  mechanismEnabled.set(true);
  shotOffset.set(1.5);
  scoringTarget.set('CENTER');
  intakeMode.set('COLLECT');

  // Supplementary Team 2064 robot telemetry visible in the NT inspector
  const batteryVoltage = repo.entry(DEMO_TELEMETRY_TOPICS.batteryVoltage);
  const alliance = repo.entry(DEMO_TELEMETRY_TOPICS.alliance);
  const matchPhase = repo.entry(DEMO_TELEMETRY_TOPICS.matchPhase);
  const driveMode = repo.entry(DEMO_TELEMETRY_TOPICS.driveMode);
  const visionTargets = repo.entry(DEMO_TELEMETRY_TOPICS.visionTargets);
  const elevatorState = repo.entry(DEMO_TELEMETRY_TOPICS.elevatorState);
  const intakeState = repo.entry(DEMO_TELEMETRY_TOPICS.intakeState);
  const climbState = repo.entry(DEMO_TELEMETRY_TOPICS.climbState);

  batteryVoltage.set(12.64);
  alliance.set('Blue');
  matchPhase.set('Teleop');
  driveMode.set('Field-Oriented');
  visionTargets.set(2);
  elevatorState.set('L3_READY');
  intakeState.set('HOLDING_CORAL');
  climbState.set('STOWED');

  if (typeof window === 'undefined') {
    return () => {};
  }

  let tickCount = 0;
  let postMatchHold = 0;

  const timer = window.setInterval(() => {
    tickCount++;

    // Gentle live match clock countdown (resets cleanly to 2:15 after brief post-match pause)
    const currentSeconds = gameTime.current.value ?? 118;
    let nextSeconds = currentSeconds;
    if (currentSeconds > 0) {
      nextSeconds = currentSeconds - 1;
      postMatchHold = 0;
    } else if (postMatchHold < 3) {
      postMatchHold++;
    } else {
      nextSeconds = 135;
      postMatchHold = 0;
    }

    gameTime.set(nextSeconds);
    exampleMatchTime.set(nextSeconds);

    const phase =
      nextSeconds === 0 ? 'Post-Match' : nextSeconds <= 30 ? 'Endgame' : 'Teleop';
    matchPhase.set(phase);

    // Subtle roboRIO battery voltage ripple (12.50–12.74 V)
    const voltage = Number((12.62 + Math.sin(tickCount * 0.45) * 0.11).toFixed(2));
    batteryVoltage.set(voltage);

    // Gentle cycle on read-only game piece / alignment sensors so telemetry tiles feel alive
    const cyclePos = tickCount % 16;
    const loaded = cyclePos < 11;
    hasCoral.set(loaded);
    hasGamePiece.set(loaded);
    clamped.set(cyclePos < 13);
    atPosition.set(cyclePos % 8 < 6);
    hopperFull.set(cyclePos < 10);
    intakeState.set(loaded ? 'HOLDING_CORAL' : 'INTAKING');
    visionTargets.set(cyclePos % 6 === 0 ? 1 : 2);
  }, 1000);

  return () => {
    window.clearInterval(timer);
  };
}

function sampleCubicSegment(
  name: string,
  p0: FieldPoint,
  p1: FieldPoint,
  p2: FieldPoint,
  p3: FieldPoint,
  steps = 20
): SampledPathSegment {
  const points: FieldPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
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

  let lengthMeters = 0;
  for (let i = 1; i < points.length; i++) {
    lengthMeters += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return { name, points, lengthMeters };
}

function buildTrajectory(autoName: string, segments: SampledPathSegment[]): AutoTrajectory {
  return {
    autoName,
    fieldLengthMeters: 17.548,
    fieldWidthMeters: 8.052,
    segments,
    totalLengthMeters: segments.reduce((sum, s) => sum + s.lengthMeters, 0),
    missingPaths: []
  };
}

const DEMO_TRAJECTORIES: Record<string, AutoTrajectory> = {
  'Left Start': buildTrajectory('Left Start', [
    sampleCubicSegment(
      'Left Start to Reef J',
      { x: 7.15, y: 6.2 },
      { x: 6.35, y: 6.15 },
      { x: 5.75, y: 5.55 },
      { x: 5.15, y: 5.15 }
    ),
    sampleCubicSegment(
      'Reef J to Left Feeder',
      { x: 5.15, y: 5.15 },
      { x: 4.1, y: 6.1 },
      { x: 2.65, y: 6.8 },
      { x: 1.45, y: 7.0 }
    ),
    sampleCubicSegment(
      'Left Feeder to Reef K',
      { x: 1.45, y: 7.0 },
      { x: 2.35, y: 6.25 },
      { x: 3.1, y: 5.65 },
      { x: 3.85, y: 5.1 }
    )
  ]),
  'Center Start': buildTrajectory('Center Start', [
    sampleCubicSegment(
      'Center Start to Reef G',
      { x: 7.15, y: 4.03 },
      { x: 6.7, y: 4.03 },
      { x: 6.25, y: 4.03 },
      { x: 5.82, y: 4.03 }
    ),
    sampleCubicSegment(
      'Reef G to Barge Clear',
      { x: 5.82, y: 4.03 },
      { x: 6.5, y: 4.25 },
      { x: 6.85, y: 5.05 },
      { x: 7.1, y: 5.75 }
    )
  ]),
  'Right Start': buildTrajectory('Right Start', [
    sampleCubicSegment(
      'Right Start to Reef E',
      { x: 7.15, y: 1.85 },
      { x: 6.35, y: 1.9 },
      { x: 5.75, y: 2.5 },
      { x: 5.15, y: 2.9 }
    ),
    sampleCubicSegment(
      'Reef E to Right Feeder',
      { x: 5.15, y: 2.9 },
      { x: 4.1, y: 1.95 },
      { x: 2.65, y: 1.25 },
      { x: 1.45, y: 1.05 }
    ),
    sampleCubicSegment(
      'Right Feeder to Reef D',
      { x: 1.45, y: 1.05 },
      { x: 2.35, y: 1.8 },
      { x: 3.1, y: 2.4 },
      { x: 3.85, y: 2.95 }
    )
  ]),
  'Buddy Save': buildTrajectory('Buddy Save', [
    sampleCubicSegment(
      'Buddy Push',
      { x: 7.15, y: 4.95 },
      { x: 7.65, y: 4.95 },
      { x: 7.35, y: 5.45 },
      { x: 6.45, y: 5.15 }
    ),
    sampleCubicSegment(
      'Reef H Score',
      { x: 6.45, y: 5.15 },
      { x: 6.05, y: 4.95 },
      { x: 5.75, y: 4.7 },
      { x: 5.45, y: 4.55 }
    )
  ])
};

export function getDemoAutoPreview(name: string): AutoPreviewResponse {
  const trajectory = DEMO_TRAJECTORIES[name] ?? DEMO_TRAJECTORIES['Left Start'];
  return {
    kind: 'pathplanner',
    source: 'robot-cache',
    trajectory: trajectory.autoName === name ? trajectory : { ...trajectory, autoName: name }
  };
}
