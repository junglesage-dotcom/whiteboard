# AIDW System Architecture Notes

1. **Offline-First Persistence**: All workspaces, folders, projects, boards, objects, templates, settings, and recovery snapshots are stored locally in SQLite (`aidw.sqlite`) alongside an `assets/` directory for binary media (PNG, JPEG, SVG, GIF, PDF).
2. **Renderer Independence**: The authoritative `CanvasObject` schema lives in `src-tauri/src/core/objects/` and `shared/types/document.ts`. Konva.js renders the active viewport without leaking Konva-internal formats into persisted state.
3. **Command-Based History**: Every committed edit (create, move/resize/style update, delete, erase, AI approval) is recorded in `HistoryManager` so undo/redo stays deterministic and atomic.
4. **AI Safeguard**: AI proposals are staged via `request_ai_proposal` and only committed to the canvas after explicit user approval via `approve_ai_proposal`.
