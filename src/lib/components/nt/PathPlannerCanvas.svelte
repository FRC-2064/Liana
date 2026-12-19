<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { AutoTrajectory, FieldPoint } from '$lib/server/pathplanner';

  interface Props {
    trajectory: AutoTrajectory;
  }

  let { trajectory }: Props = $props();

  const allPoints = $derived.by(() => {
    const pts: FieldPoint[] = [];
    for (const seg of trajectory.segments) {
      for (const p of seg.points) {
        pts.push(p);
      }
    }
    return pts;
  });

  // Convert FRC field coordinates (origin bottom-left, +X right, +Y up) into SVG viewBox (origin top-left)
  const W = 480;
  const H = 220;
  const PAD = 14;

  function toSvg(pt: FieldPoint): { x: number; y: number } {
    const innerW = W - PAD * 2;
    const innerH = H - PAD * 2;
    const x = PAD + (pt.x / trajectory.fieldLengthMeters) * innerW;
    const y = PAD + (1 - pt.y / trajectory.fieldWidthMeters) * innerH;
    return { x, y };
  }

  const segmentPaths = $derived(
    trajectory.segments
      .filter((s) => s.points.length > 0)
      .map((seg, idx) => {
        const d = seg.points
          .map((pt, i) => {
            const p = toSvg(pt);
            return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
          })
          .join(' ');
        return { name: seg.name, d, idx };
      })
  );

  // Smooth looping robot dot animation along the concatenated points
  let progress = $state(0);
  let rafId: number | null = null;
  let lastTime: number | null = null;

  $effect(() => {
    void trajectory.autoName;
    progress = 0;
    lastTime = null;
    if (typeof window === 'undefined' || allPoints.length < 2) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      progress = 1;
      return;
    }

    const durationMs = Math.max(2400, Math.min(7000, trajectory.totalLengthMeters * 450));

    const tick = (now: number) => {
      if (lastTime === null) lastTime = now;
      const dt = now - lastTime;
      lastTime = now;
      progress = (progress + dt / durationMs) % 1;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    };
  });

  onDestroy(() => {
    if (rafId !== null) cancelAnimationFrame(rafId);
  });

  const robotPose = $derived.by(() => {
    if (allPoints.length === 0) return null;
    if (allPoints.length === 1) return { ...toSvg(allPoints[0]), angleDeg: 0 };

    const scaled = progress * (allPoints.length - 1);
    const idx = Math.min(allPoints.length - 2, Math.floor(scaled));
    const frac = scaled - idx;
    const p1 = toSvg(allPoints[idx]);
    const p2 = toSvg(allPoints[idx + 1]);
    const x = p1.x + (p2.x - p1.x) * frac;
    const y = p1.y + (p2.y - p1.y) * frac;
    const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
    return { x, y, angleDeg };
  });

  const startPoint = $derived(allPoints.length > 0 ? toSvg(allPoints[0]) : null);
  const endPoint = $derived(allPoints.length > 0 ? toSvg(allPoints[allPoints.length - 1]) : null);
</script>

<div
  class="relative flex aspect-video w-full flex-col justify-between overflow-hidden rounded-[16px] p-3"
  style="background: var(--color-surface-container-lowest)"
>
  <svg viewBox={`0 0 ${W} ${H}`} class="h-full w-full" role="img" aria-label={`PathPlanner preview for ${trajectory.autoName}`}>
    <!-- Tonal field perimeter & midline (no 1px border on outer card) -->
    <rect
      x={PAD}
      y={PAD}
      width={W - PAD * 2}
      height={H - PAD * 2}
      rx="10"
      fill="var(--color-surface-container-low)"
    />
    <line
      x1={W / 2}
      y1={PAD}
      x2={W / 2}
      y2={H - PAD}
      stroke="var(--color-surface-container-highest)"
      stroke-width="2"
      stroke-dasharray="5 5"
    />
    <!-- Alliance wing markers -->
    <line
      x1={PAD + (W - PAD * 2) * 0.22}
      y1={PAD}
      x2={PAD + (W - PAD * 2) * 0.22}
      y2={H - PAD}
      stroke="var(--color-info-container)"
      stroke-width="2"
      opacity="0.7"
    />
    <line
      x1={W - PAD - (W - PAD * 2) * 0.22}
      y1={PAD}
      x2={W - PAD - (W - PAD * 2) * 0.22}
      y2={H - PAD}
      stroke="var(--color-error-container)"
      stroke-width="2"
      opacity="0.7"
    />

    {#each segmentPaths as seg (seg.idx)}
      <path
        d={seg.d}
        fill="none"
        stroke={seg.idx % 2 === 0 ? 'var(--color-primary)' : 'var(--color-teal-vivid)'}
        stroke-width="3.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        opacity="0.92"
      />
    {/each}

    {#if startPoint}
      <circle cx={startPoint.x} cy={startPoint.y} r="5.5" fill="var(--color-success-vivid)" />
    {/if}
    {#if endPoint}
      <circle cx={endPoint.x} cy={endPoint.y} r="5.5" fill="var(--color-warning-vivid)" />
    {/if}

    {#if robotPose}
      <g transform={`translate(${robotPose.x.toFixed(1)}, ${robotPose.y.toFixed(1)}) rotate(${robotPose.angleDeg.toFixed(1)})`}>
        <rect
          x="-8"
          y="-7"
          width="16"
          height="14"
          rx="4"
          fill="var(--color-primary)"
        />
        <polygon points="9,0 3,-4 3,4" fill="var(--color-on-primary)" />
      </g>
    {/if}
  </svg>

  <div class="flex items-center justify-between gap-2 pt-1">
    <span class="type-label-sm truncate" style="color: var(--color-on-surface-variant)">
      {trajectory.segments.length} path{trajectory.segments.length === 1 ? '' : 's'}
      {#if trajectory.missingPaths.length > 0}
        · {trajectory.missingPaths.length} missing
      {/if}
    </span>
    <span class="type-label-sm type-num" style="color: var(--color-on-surface-subtle)">
      {trajectory.totalLengthMeters.toFixed(2)} m
    </span>
  </div>
</div>
