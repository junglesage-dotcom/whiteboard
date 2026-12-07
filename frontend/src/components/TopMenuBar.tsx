import React from "react";
import {
  Download,
  FilePlus2,
  FolderOpen,
  LayoutGrid,
  Menu,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Undo2,
  Upload,
} from "lucide-react";
import type Konva from "konva";
import { save as saveDialog, open as openDialog } from "@tauri-apps/plugin-dialog";
import { aidwApi } from "../services/tauriBridge";
import { useWorkspaceStore } from "../state/useWorkspaceStore";

interface TopMenuBarProps {
  stageRef: React.RefObject<Konva.Stage>;
}

export const TopMenuBar: React.FC<TopMenuBarProps> = ({ stageRef }) => {
  const {
    activeWorkspaceId,
    activeProjectId,
    projects,
    activeBoard,
    saveStatus,
    lastSavedAt,
    recovery,
    toggleNavRail,
    setActiveModal,
    setPresentationMode,
    undo,
    redo,
    saveNow,
    restoreRecovery,
    dismissRecovery,
    openProject,
  } = useWorkspaceStore();

  const currentProject = projects.find((p) => p.id === activeProjectId);

  const handleExportRasterOrPdf = async (format: "png" | "jpeg" | "pdf") => {
    if (!stageRef.current || !activeBoard) return;
    const ext = format === "jpeg" ? "jpg" : format;
    const outPath = await saveDialog({
      defaultPath: `${activeBoard.board.name}.${ext}`,
      filters: [{ name: format.toUpperCase(), extensions: [ext] }],
    });
    if (!outPath) return;

    const dataUrl = stageRef.current.toDataURL({ pixelRatio: 2 });
    await aidwApi.exportBoardImageOrPdf(outPath, format, dataUrl);
  };

  const handleExportSvg = async () => {
    if (!activeBoard) return;
    const outPath = await saveDialog({
      defaultPath: `${activeBoard.board.name}.svg`,
      filters: [{ name: "SVG Vector", extensions: ["svg"] }],
    });
    if (!outPath) return;
    await aidwApi.exportBoardSvgFile(activeBoard.board.id, outPath);
  };

  const handleExportAidw = async () => {
    if (!activeProjectId || !currentProject) return;
    const outPath = await saveDialog({
      defaultPath: `${currentProject.name}.aidw`,
      filters: [{ name: "AIDW Project", extensions: ["aidw"] }],
    });
    if (!outPath) return;
    await aidwApi.exportProjectArchive(activeProjectId, outPath);
  };

  const handleImportAidw = async () => {
    if (!activeWorkspaceId) return;
    const path = await openDialog({
      multiple: false,
      filters: [{ name: "AIDW Project", extensions: ["aidw"] }],
    });
    if (typeof path === "string") {
      const res = await aidwApi.importProjectArchive(activeWorkspaceId, path);
      await openProject(res.project.id);
    }
  };

  return (
    <header className="flex flex-col border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      {recovery?.hasRecovery && (
        <div className="flex items-center justify-between bg-amber-50 px-4 py-1.5 text-xs text-amber-900 border-b border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-900">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>
              Recovery snapshot available for <strong>{recovery.projectName}</strong> (saved{" "}
              {recovery.lastSavedAt ? new Date(recovery.lastSavedAt).toLocaleString() : "recently"}).
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void restoreRecovery()}
              className="rounded bg-amber-600 px-2.5 py-0.5 font-medium text-white hover:bg-amber-700"
            >
              Restore Snapshot
            </button>
            <button
              type="button"
              onClick={dismissRecovery}
              className="rounded px-2 py-0.5 hover:bg-amber-200/60 dark:hover:bg-amber-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex h-11 items-center justify-between px-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleNavRail}
            title="Toggle Navigation Rail"
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2 pr-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-xs font-bold text-white">
              A
            </div>
            <span className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              AIDW
            </span>
          </div>

          <span className="text-slate-300 dark:text-slate-700">/</span>

          <button
            type="button"
            onClick={() => setActiveModal("projects")}
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
            <span>{currentProject?.name ?? "Project"}</span>
          </button>

          <div className="ml-2 flex items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-800">
            <button
              type="button"
              disabled={!activeBoard?.canUndo}
              onClick={() => void undo()}
              title={activeBoard?.undoLabel ? `Undo: ${activeBoard.undoLabel}` : "Undo"}
              className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!activeBoard?.canRedo}
              onClick={() => void redo()}
              title={activeBoard?.redoLabel ? `Redo: ${activeBoard.redoLabel}` : "Redo"}
              className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void saveNow()}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            title={lastSavedAt ? `Last saved ${new Date(lastSavedAt).toLocaleTimeString()}` : "Save Snapshot"}
          >
            <Save className="h-3.5 w-3.5 text-emerald-600" />
            <span>{saveStatus === "saving" ? "Saving..." : "Save"}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal("templates")}
            className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Templates</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveModal("ai")}
            className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/60 dark:text-violet-300 dark:hover:bg-violet-900/60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Assist</span>
          </button>

          <button
            type="button"
            onClick={() => setPresentationMode(true)}
            className="flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Present</span>
          </button>

          {/* Export Dropdown Actions */}
          <div className="relative group">
            <button
              type="button"
              className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
            <div className="invisible absolute right-0 top-full z-40 mt-1 w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg group-hover:visible dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => void handleExportRasterOrPdf("pdf")}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Export Board as PDF
              </button>
              <button
                type="button"
                onClick={() => void handleExportRasterOrPdf("png")}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Export Board as PNG
              </button>
              <button
                type="button"
                onClick={() => void handleExportRasterOrPdf("jpeg")}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Export Board as JPEG
              </button>
              <button
                type="button"
                onClick={() => void handleExportSvg()}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Export Board as SVG
              </button>
              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => void handleExportAidw()}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium text-blue-600 hover:bg-slate-100 dark:text-blue-400 dark:hover:bg-slate-800"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Save Project (.aidw)
              </button>
              <button
                type="button"
                onClick={() => void handleImportAidw()}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Project (.aidw)
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
