<script lang="ts">
  import type { AppController } from '$lib/app/controller.svelte';
  import NtAdjustment from '$lib/components/nt/NtAdjustment.svelte';
  import NtBool from '$lib/components/nt/NtBool.svelte';
  import NtTimer from '$lib/components/nt/NtTimer.svelte';
  import SelectedAuto from '$lib/components/nt/SelectedAuto.svelte';
  import { PrototypeTopics } from './topics';
  import { PrototypeValues } from './values';

  interface Props {
    controller: AppController;
  }

  let { controller }: Props = $props();
</script>

<div class="grid gap-3 lg:grid-cols-12">
  <!-- Left column: Match telemetry & Auto selector -->
  <div class="space-y-3 lg:col-span-5">
    <NtTimer repository={controller.repository} topic={PrototypeTopics.gameTime} />

    <div class="grid grid-cols-2 gap-3">
      <NtBool
        repository={controller.repository}
        name="At position"
        topic={PrototypeTopics.atPosition}
        trueLabel="Ready"
        falseLabel="Moving"
      />
      <NtBool
        repository={controller.repository}
        name="Hopper full"
        topic={PrototypeTopics.hopperFull}
        trueLabel="Full"
        falseLabel="Open"
      />
    </div>

    <SelectedAuto
      {controller}
      availableAutosTopic={PrototypeTopics.availableAutos}
      selectedAutoTopic={PrototypeTopics.selectedAuto}
    />
  </div>

  <!-- Right column: Mechanism trim adjustments -->
  <div class="space-y-3 lg:col-span-7">
    <NtAdjustment
      repository={controller.repository}
      title="Hood angle"
      topic={PrototypeTopics.hoodAngle}
      incrementAmount={PrototypeValues.hoodIncrement}
      minValue={PrototypeValues.hoodMin}
      maxValue={PrototypeValues.hoodMax}
      unit="deg"
      negativeText="Down"
      positiveText="Up"
    />

    <NtAdjustment
      repository={controller.repository}
      title="Flywheel speed"
      topic={PrototypeTopics.flywheelRpm}
      incrementAmount={PrototypeValues.flywheelIncrement}
      minValue={PrototypeValues.flywheelMin}
      maxValue={PrototypeValues.flywheelMax}
      unit="RPM"
      negativeText="Slower"
      positiveText="Faster"
    />

    <NtAdjustment
      repository={controller.repository}
      title="Turret angle"
      topic={PrototypeTopics.turretAngle}
      incrementAmount={PrototypeValues.turretIncrement}
      minValue={PrototypeValues.turretMin}
      maxValue={PrototypeValues.turretMax}
      unit="deg"
      negativeText="Left"
      positiveText="Right"
    />
  </div>
</div>
