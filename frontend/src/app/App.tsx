import React, { useEffect, useRef, useState } from "react";
import type Konva from "konva";
import { InfiniteCanvas } from "../canvas/InfiniteCanvas";
import { BottomStatusBar } from "../components/BottomStatusBar";
import { LeftToolPanel } from "../components/LeftToolPanel";
import { NavigationRail } from "../components/NavigationRail";
import { RightPropertiesPanel } from "../components/RightPropertiesPanel";
import { TopMenuBar } from "../components/TopMenuBar";
import { AiAssistantPanel } from "../modules/ai/AiAssistantPanel";
import { ChartBuilderModal } from "../modules/diagrams/ChartBuilderModal";
import { PdfAnnotatorModal } from "../modules/documents/PdfAnnotatorModal";
import { MathWorkspaceModal } from "../modules/mathematics/MathWorkspaceModal";
import { PresentationOverlay } from "../modules/presentations/PresentationOverlay";
import { ProjectsModal } from "../modules/projects/ProjectsModal";
import { useToolStore } from "../state/useToolStore";
import { useWorkspaceStore } from "../state/useWorkspaceStore";

export const App: React.FC = () => {
  const stageRef = useRef<Konva.Stage>(null);
  const [pointerCoords, setPointerCoords] = useState({ x: 0, y: 0 });

  const {
    initialized,
    loading,
    error,
    settings,
    activeProjectId,
    bootstrap,
    undo,
    redo,
    deleteSelectedObjects,
    saveNow,
    clearError,
  } = useWorkspaceStore();

  const setActiveTool = useToolStore((s) => s.setActiveTool);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // Apply app-level light/dark/system theme
  useEffect(() => {
    const theme = settings?.appTheme ?? "system";
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else if (theme === "light") {
      root.classList.remove("dark");
    } else {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.classList.toggle("dark", prefersDark);
    }
  }, [settings?.appTheme]);

  // Periodic background autosave recovery snapshot
  useEffect(() => {
    if (!initialized || !activeProjectId) return;
    const intervalMs = Math.max(5, settings?.autosaveIntervalSeconds ?? 15) * 1000;
    const timer = window.setInterval(() => {
      void saveNow();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [initialized, activeProjectId, settings?.autosaveIntervalSeconds, saveNow]);

  // Global keyboard shortcuts (Ctrl+Z, Ctrl+Y, Delete, V)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          void redo();
        } else {
          void undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        void redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveNow();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        void deleteSelectedObjects();
      } else if (e.key.toLowerCase() === "v" && !e.ctrlKey) {
        setActiveTool("select");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, saveNow, deleteSelectedObjects, setActiveTool]);

  if (!initialized && loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-200">
        <div className="text-center space-y-2">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm font-medium">Loading AIDW Offline Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopMenuBar stageRef={stageRef} />

      {error && (
        <div className="flex items-center justify-between bg-red-50 px-4 py-1.5 text-xs text-red-700 border-b border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900">
          <span>{error}</span>
          <button type="button" onClick={clearError} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <NavigationRail />
        <LeftToolPanel />
        <InfiniteCanvas
          stageRef={stageRef}
          onPointerCoordsChange={(x, y) => setPointerCoords({ x, y })}
        />
        <RightPropertiesPanel />
      </div>

      <BottomStatusBar pointerCoords={pointerCoords} />

      {/* Domain Modals & Presentation Overlay */}
      <ProjectsModal />
      <PdfAnnotatorModal />
      <MathWorkspaceModal />
      <ChartBuilderModal />
      <AiAssistantPanel />
      <PresentationOverlay stageRef={stageRef} />
    </div>
  );
};
