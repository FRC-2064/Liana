<script lang="ts">
  import { Banner, Card } from '@frc2064/ui';
  import type { AppController } from '$lib/app/controller.svelte';
  import NtAdjustment from '$lib/components/nt/NtAdjustment.svelte';
  import NtMomentary from '$lib/components/nt/NtMomentary.svelte';
  import NtBool from '$lib/components/nt/NtBool.svelte';
  import NtButtonGroup from '$lib/components/nt/NtButtonGroup.svelte';
  import NtTimer from '$lib/components/nt/NtTimer.svelte';
  import { ExampleTopics } from './topics';
  import { ExampleValues } from './values';

  interface Props {
    controller: AppController;
  }

  let { controller }: Props = $props();

  const titleCase = (value: string) =>
    value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

  const targetOptions = ExampleValues.targets.map((v) => ({ value: v, label: titleCase(v) }));
  const intakeOptions = ExampleValues.intakeModes.map((v) => ({ value: v, label: titleCase(v) }));
</script>

<div class="space-y-4">
  <Banner tone="info" title="Student starter board">
    Copy <span class="type-mono">src/lib/layouts/example/</span> and register it in
    <span class="type-mono">src/lib/layouts/registry.ts</span> to build a custom season board.
  </Banner>

  <div class="grid gap-3 lg:grid-cols-12">
    <!-- Match status panel -->
    <div class="space-y-3 lg:col-span-5">
      <NtTimer repository={controller.repository} topic={ExampleTopics.matchTime} />

      <div class="grid grid-cols-2 gap-3">
        <NtBool
          repository={controller.repository}
          name="Robot ready"
          topic={ExampleTopics.robotReady}
          trueLabel="Ready"
          falseLabel="Not ready"
          falseTone="warning"
        />
        <NtBool
          repository={controller.repository}
          name="Has piece"
          topic={ExampleTopics.hasGamePiece}
          trueLabel="Loaded"
          falseLabel="Empty"
        />
      </div>

      <NtBool
        repository={controller.repository}
        name="Mechanism enabled"
        topic={ExampleTopics.mechanismEnabled}
        isSwitch
        trueLabel="Enabled"
        falseLabel="Disabled"
      />
    </div>

    <!-- Operator controls panel -->
    <div class="space-y-3 lg:col-span-7">
      <NtMomentary
        repository={controller.repository}
        topic={ExampleTopics.momentary}
        name="Hold to test"
      />

      <NtAdjustment
        repository={controller.repository}
        title="Shot offset"
        topic={ExampleTopics.shotOffset}
        incrementAmount={ExampleValues.offsetIncrement}
        minValue={ExampleValues.offsetMin}
        maxValue={ExampleValues.offsetMax}
        negativeText="-0.5"
        positiveText="+0.5"
      />

      <Card padding="md" class="space-y-3">
        <h2 class="type-headline">Scoring target</h2>
        <NtButtonGroup
          repository={controller.repository}
          topic={ExampleTopics.scoringTarget}
          options={targetOptions}
          direction="grid"
          columnsClass="grid-cols-3"
          ariaLabel="Scoring target"
        />
      </Card>

      <Card padding="md" class="space-y-3">
        <h2 class="type-headline">Intake mode</h2>
        <NtButtonGroup
          repository={controller.repository}
          topic={ExampleTopics.intakeMode}
          options={intakeOptions}
          variant="segmented"
          ariaLabel="Intake mode"
        />
      </Card>
    </div>
  </div>
</div>
