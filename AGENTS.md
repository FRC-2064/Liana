# Liana Agent Guidelines

Before creating or editing UI in this repository, read `node_modules/@frc2064/ui/AGENTS.md` (and `node_modules/@frc2064/ui/DESIGN.md`) and follow every rule there.

## Key Liana Invariants

1. **Dashboard Mode (`@frc2064/ui/ui.css`)**: Zero `1px` borders on cards, lists, headers, or controls. Zero drop shadows on cards or tiles. Use tonal layering (`--color-surface` ↔ `--color-surface-container` ↔ `--color-surface-container-high`).
2. **Panther Red (`#CD2030`)** is reserved strictly for the 2064 brand lockup. Never use red for selected buttons or focus rings; use `--color-primary` / `--color-primary-container` and semantic tokens.
3. **Offline competition field**: Never rely on external CDNs at runtime. Fonts live in `static/fonts/`.
4. **NetworkTables 4 topic contract**: Preserve `Liana/<path>` resolution in `src/lib/nt/types.ts` so existing robot code keeps working without changes.
