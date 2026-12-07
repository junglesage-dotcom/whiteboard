# Advanced Interactive Desktop Whiteboard (AIDW)

AIDW is a standalone, offline-first Windows desktop whiteboard application built with **Tauri 2**, **Rust**, **SQLite**, **React**, **TypeScript**, **Tailwind CSS**, and **Konva.js**.

## Architecture

- **Rust Backend (`src-tauri/`)**: Owns the durable document model, SQLite persistence, undo/redo command history, stroke simplification & smoothing, geometry helpers, safe math evaluator, `.aidw` zip archive packaging, recovery snapshots, SVG/PDF/image export, and provider-independent AI proposal orchestration.
- **React + Konva Frontend (`frontend/src/`)**: Manages immediate pointer/stylus drawing feedback, infinite canvas pan/zoom with viewport culling, contextual properties panel, PDF.js multi-page import, KaTeX equation editor, chart builder, and presentation mode.
- **Shared Contracts (`shared/`)**: Typed TypeScript interfaces and Zod schemas aligned with Rust Serde models.

## Development Commands

```powershell
# Install frontend dependencies
npm.cmd install

# Run frontend unit tests (Vitest)
npm.cmd test

# Build frontend production bundle
npm.cmd run build

# Run Rust backend unit & integration tests
Push-Location src-tauri; cargo test; Pop-Location

# Run full Tauri desktop application in dev mode
npx.cmd tauri dev

# Build distributable Windows desktop application
npx.cmd tauri build
```
