import React from "react";
import { Copy, Maximize2, Plus, Trash2, WifiOff, ZoomIn, ZoomOut } from "lucide-react";
import { useWorkspaceStore } from "../state/useWorkspaceStore";

interface BottomStatusBarProps {
  pointerCoords: { x: number; y: number };
}

export const BottomStatusBar: React.FC<BottomStatusBarProps> = ({ pointerCoords }) => {
  const {
    boards,
    activeBoard,
    selectBoard,
    createBoard,
    duplicateBoard,
    deleteBoard,
    updateBoardSettings,
    saveStatus,
  } = useWorkspaceStore();

  const zoom = activeBoard?.board.viewportZoom ?? 1;

  const setZoomClamped = (nextZoom: number) => {
    const clamped = Math.min(8, Math.max(0.15, nextZoom));
    void updateBoardSettings({
      viewportX: activeBoard?.board.viewportX ?? 0,
      viewportY: activeBoard?.board.viewportY ?? 0,
      viewportZoom: clamped,
    });
  };

  const resetView = () => {
    void updateBoardSettings({ viewportX: 0, viewportY: 0, viewportZoom: 1 });
  };

  return (
    <footer className="flex h-9 items-center justify-between border-t border-slate-200 bg-slate-50 px-3 text-xs dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
      {/* Board Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto">
        {boards.map((board) => {
          const active = board.id === activeBoard?.board.id;
          return (
            <div
              key={board.id}
              className={`group flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                active
                  ? "bg-white font-semibold text-blue-700 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-blue-300 dark:ring-slate-700"
                  : "text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800/60"
              }`}
            >
              <button
                type="button"
                onClick={() => void selectBoard(board.id)}
                className="truncate max-w-[140px]"
              >
                {board.name}
              </button>
              {active && (
                <div className="ml-1 flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => void duplicateBoard(board.id)}
                    title="Duplicate Board"
                    className="rounded p-0.5 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  {boards.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void deleteBoard(board.id)}
                      title="Delete Board"
                      className="rounded p-0.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => void createBoard(`Board ${boards.length + 1}`)}
          title="Add New Board"
          className="ml-1 flex items-center gap-1 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Board</span>
        </button>
      </div>

      {/* Status, Coordinates & Zoom */}
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 sm:flex">
          <WifiOff className="h-3 w-3" />
          Offline Ready
        </span>

        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {activeBoard?.objects.length ?? 0} objects
        </span>

        <span className="hidden font-mono text-[11px] text-slate-500 dark:text-slate-400 md:inline">
          ({pointerCoords.x}, {pointerCoords.y})
        </span>

        <span
          className={`text-[11px] font-medium ${
            saveStatus === "saved"
              ? "text-emerald-600"
              : saveStatus === "saving"
                ? "text-blue-600"
                : "text-amber-600"
          }`}
        >
          {saveStatus === "saved" ? "Saved" : saveStatus === "saving" ? "Saving..." : "Unsaved"}
        </span>

        <div className="flex items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setZoomClamped(zoom / 1.15)}
            title="Zoom Out"
            className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-11 text-center font-mono text-[11px]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoomClamped(zoom * 1.15)}
            title="Zoom In"
            className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            title="Reset View (100%)"
            className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};
