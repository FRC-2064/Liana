export const ExampleValues = {
  targetLeft: 'LEFT',
  targetCenter: 'CENTER',
  targetRight: 'RIGHT',
  targets: ['LEFT', 'CENTER', 'RIGHT'] as const,

  intakeOff: 'OFF',
  intakeCollect: 'COLLECT',
  intakeEject: 'EJECT',
  intakeModes: ['OFF', 'COLLECT', 'EJECT'] as const,

  offsetDefault: 0,
  offsetIncrement: 0.5,
  offsetMin: -10,
  offsetMax: 10
} as const;
