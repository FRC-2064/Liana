<script lang="ts">
  import { Card } from '@frc2064/ui';
  import type { AppController } from '$lib/app/controller.svelte';
  import NtBool from '$lib/components/nt/NtBool.svelte';
  import NtButtonGroup from '$lib/components/nt/NtButtonGroup.svelte';
  import NtTimer from '$lib/components/nt/NtTimer.svelte';
  import SelectedAuto from '$lib/components/nt/SelectedAuto.svelte';
  import HexagonRing from './HexagonRing.svelte';
  import { ReefscapeTopics } from './topics';
  import { ReefscapeValues } from './values';

  interface Props {
    controller: AppController;
  }

  let { controller }: Props = $props();

  const titleCase = (value: string) =>
    value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

  const cageOptions = ReefscapeValues.cageLocations.map((v) => ({ value: v, label: titleCase(v) }));
  const feederOptions = ReefscapeValues.feederLocations.map((v) => ({
    value: v,
    label: titleCase(v)
  }));
  const reefOptions = ReefscapeValues.reefLocations.map((v) => ({ value: v, label: v }));
  const levelOptions = ReefscapeValues.reefLevels.map((level) => ({
    value: level,
    label: level === 0 ? 'Remove algae' : level === 1 ? 'Level 1 (Trough)' : `Level ${level}`
  }));
  const scoreOptions = ReefscapeValues.scoreLocations.map((v) => ({
    value: v,
    label: titleCase(v)
  }));
</script>

<div class="grid gap-3 lg:grid-cols-12">
  <!-- Left column: Match telemetry & Auto selector -->
  <div class="space-y-3 lg:col-span-4">
    <NtTimer repository={controller.repository} topic={ReefscapeTopics.gameTime} />

    <div class="grid grid-cols-2 gap-3">
      <NtBool
        repository={controller.repository}
        name="Coral"
        topic={ReefscapeTopics.hasCoral}
        trueLabel="Loaded"
        falseLabel="Empty"
      />
      <NtBool
        repository={controller.repository}
        name="Clamped"
        topic={ReefscapeTopics.clamped}
        trueLabel="Clamped"
        falseLabel="Open"
      />
    </div>

    <SelectedAuto
      {controller}
      availableAutosTopic={ReefscapeTopics.availableAutos}
      selectedAutoTopic={ReefscapeTopics.selectedAuto}
    />
  </div>

  <!-- Center column: Cage, 12-branch Reef hexagon, Feeder -->
  <div class="space-y-3 lg:col-span-5">
    <Card padding="md" class="space-y-3">
      <h2 class="type-headline">Cage</h2>
      <NtButtonGroup
        repository={controller.repository}
        topic={ReefscapeTopics.cage}
        options={cageOptions}
        variant="segmented"
        ariaLabel="Cage location"
      />
    </Card>

    <Card padding="md" class="space-y-2">
      <h2 class="type-headline">Reef location</h2>
      <NtButtonGroup
        repository={controller.repository}
        topic={ReefscapeTopics.reefLocation}
        options={reefOptions}
        ariaLabel="Reef location"
      >
        {#snippet customLayout(items)}
          <HexagonRing {items} />
        {/snippet}
      </NtButtonGroup>
    </Card>

    <Card padding="md" class="space-y-3">
      <h2 class="type-headline">Feeder</h2>
      <NtButtonGroup
        repository={controller.repository}
        topic={ReefscapeTopics.feeder}
        options={feederOptions}
        variant="segmented"
        ariaLabel="Feeder side"
      />
    </Card>
  </div>

  <!-- Right column: Reef level & Scoring target -->
  <div class="space-y-3 lg:col-span-3">
    <Card padding="md" class="space-y-3">
      <h2 class="type-headline">Level</h2>
      <NtButtonGroup
        repository={controller.repository}
        topic={ReefscapeTopics.reefLevel}
        options={levelOptions}
        direction="column"
        ariaLabel="Reef scoring level"
      />
    </Card>

    <Card padding="md" class="space-y-3">
      <h2 class="type-headline">Score target</h2>
      <NtButtonGroup
        repository={controller.repository}
        topic={ReefscapeTopics.scoreLocation}
        options={scoreOptions}
        direction="column"
        ariaLabel="Score location"
      />
    </Card>
  </div>
</div>
