import React from "react";
import {
  BarChart3,
  Circle,
  Diamond,
  Eraser,
  FileText,
  Frame,
  GitCommitHorizontal,
  Hand,
  Highlighter,
  ImagePlus,
  Lock,
  Minus,
  Moon,
  MousePointer2,
  MoveUpRight,
  Paintbrush,
  Pen,
  Pencil,
  Sigma,
  Sparkles,
  Square,
  StickyNote,
  Sun,
  Triangle,
  Type,
  Unlock,
} from "lucide-react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import type { BoardBackground, ShapeKind } from "@shared/types/document";
import { aidwApi } from "../services/tauriBridge";
import { useToolStore, type ActiveTool } from "../state/useToolStore";
import { useWorkspaceStore } from "../state/useWorkspaceStore";

export const LeftToolPanel: React.FC = () => {
  const {
    activeTool,
    activeShapeKind,
    strokeColor,
    strokeWidth,
    snapToGrid,
    showMinimap,
    setActiveTool,
    setActiveShapeKind,
    setStrokeColor,
    setStrokeWidth,
    setSnapToGrid,
    setShowMinimap,
  } = useToolStore();

  const {
    activeBoard,
    activeProjectId,
    leftPanelCollapsed,
    createObject,
    registerAssetCache,
    setActiveModal,
    updateBoardSettings,
  } = useWorkspaceStore();

  if (leftPanelCollapsed) return null;

  const toolButton = (
    id: ActiveTool,
    label: string,
    icon: React.ReactNode
  ) => (
    <button
      key={id}
      type="button"
      onClick={() => setActiveTool(id)}
      title={label}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
        activeTool === id
          ? "bg-blue-600 text-white shadow-sm"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      }`}
    >
      {icon}
    </button>
  );

  const shapeButton = (kind: ShapeKind, label: string, icon: React.ReactNode) => (
    <button
      key={kind}
      type="button"
      onClick={() => setActiveShapeKind(kind)}
      title={label}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition ${
        activeTool === "shape" && activeShapeKind === kind
          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      }`}
    >
      {icon}
    </button>
  );

  const handleImportImage = async () => {
    if (!activeBoard || !activeProjectId) return;
    const path = await openDialog({
      multiple: false,
      filters: [
        { name: "Images", extensions: ["png", "jpg", "jpeg", "svg", "gif"] },
      ],
    });
    if (typeof path !== "string") return;
    const imported = await aidwApi.importAssetFile(activeProjectId, path);
    registerAssetCache(imported.asset.id, {
      dataUrl: imported.dataUrl,
      base64Data: imported.base64Data,
      mimeType: imported.asset.mimeType,
    });

    await createObject(
      {
        boardId: activeBoard.board.id,
        type: "image",
        x: 160,
        y: 140,
        width: 360,
        height: 260,
        rotation: 0,
        zIndex: (activeBoard.objects.length || 0) + 1,
        visible: true,
        locked: false,
        style: {
          strokeColor: "#1e293b",
          fillColor: "transparent",
          strokeWidth: 1,
          opacity: 1,
          lineStyle: "solid",
          fontSize: 16,
          fontFamily: "Inter, sans-serif",
          fontWeight: "normal",
          fontStyle: "normal",
          textAlign: "left",
          textColor: "#0f172a",
        },
        payload: {
          kind: "image",
          assetId: imported.asset.id,
          mimeType: imported.asset.mimeType,
          naturalWidth: 360,
          naturalHeight: 260,
        },
      },
      `Import ${imported.asset.fileName}`
    );
    setActiveTool("select");
  };

  const quickColors = ["#1e293b", "#2563eb", "#059669", "#dc2626", "#d97706", "#7c3aed"];

  return (
    <aside className="flex w-14 flex-col items-center gap-2 overflow-y-auto border-r border-slate-200 bg-white py-2.5 dark:border-slate-800 dark:bg-slate-950">
      {/* Pointer & Navigation */}
      <div className="flex flex-col gap-1">
        {toolButton("select", "Select & Move (V)", <MousePointer2 className="h-4 w-4" />)}
        {toolButton("pan", "Pan Canvas (Space)", <Hand className="h-4 w-4" />)}
      </div>

      <div className="w-8 border-t border-slate-200 dark:border-slate-800" />

      {/* Drawing Tools */}
      <div className="flex flex-col gap-1">
        {toolButton("pen", "Pen", <Pen className="h-4 w-4" />)}
        {toolButton("pencil", "Pencil", <Pencil className="h-4 w-4" />)}
        {toolButton("brush", "Brush", <Paintbrush className="h-4 w-4" />)}
        {toolButton("highlighter", "Highlighter", <Highlighter className="h-4 w-4" />)}
        {toolButton("eraser", "Eraser (Partial / Object)", <Eraser className="h-4 w-4" />)}
        {toolButton("laser", "Laser Pointer", <Sparkles className="h-4 w-4 text-rose-500" />)}
      </div>

      <div className="w-8 border-t border-slate-200 dark:border-slate-800" />

      {/* Lines, Shapes & Diagramming */}
      <div className="flex flex-col gap-1">
        {toolButton("line", "Straight Line", <Minus className="h-4 w-4" />)}
        {toolButton("arrow", "Arrow", <MoveUpRight className="h-4 w-4" />)}
        {toolButton("connector", "Diagram Connector", <GitCommitHorizontal className="h-4 w-4" />)}
        {shapeButton("rectangle", "Rectangle", <Square className="h-4 w-4" />)}
        {shapeButton("circle", "Circle / Ellipse", <Circle className="h-4 w-4" />)}
        {shapeButton("triangle", "Triangle", <Triangle className="h-4 w-4" />)}
        {shapeButton("diamond", "Flowchart Decision", <Diamond className="h-4 w-4" />)}
      </div>

      <div className="w-8 border-t border-slate-200 dark:border-slate-800" />

      {/* Text, Frames, Docs, Math & Charts */}
      <div className="flex flex-col gap-1">
        {toolButton("text", "Text Box", <Type className="h-4 w-4" />)}
        {toolButton("annotation", "Sticky Annotation", <StickyNote className="h-4 w-4" />)}
        {toolButton("frame", "Slide Frame", <Frame className="h-4 w-4" />)}

        <button
          type="button"
          onClick={() => void handleImportImage()}
          title="Import Image (PNG, JPEG, SVG, GIF)"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ImagePlus className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal("pdf")}
          title="Import & Annotate PDF Document"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <FileText className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal("math")}
          title="Mathematics & Scientific Workspace"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Sigma className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal("chart")}
          title="Insert Statistical Chart"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <BarChart3 className="h-4 w-4" />
        </button>
      </div>

      <div className="w-8 border-t border-slate-200 dark:border-slate-800" />

      {/* Quick Colors & Width */}
      <div className="flex flex-col items-center gap-1.5 py-1">
        {quickColors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setStrokeColor(c)}
            title={`Stroke color ${c}`}
            className={`h-4 w-4 rounded-full border ${
              strokeColor === c ? "ring-2 ring-blue-500 ring-offset-1" : "border-slate-300"
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
        <input
          type="range"
          min={1}
          max={20}
          value={strokeWidth}
          onChange={(e) => setStrokeWidth(Number(e.target.value))}
          title={`Stroke width: ${strokeWidth}px`}
          className="mt-1 w-10 accent-blue-600"
        />
      </div>

      <div className="mt-auto flex flex-col items-center gap-1 border-t border-slate-200 pt-2 dark:border-slate-800">
        {activeBoard && (
          <>
            <button
              type="button"
              onClick={() => {
                const order: BoardBackground[] = ["grid", "dotted", "ruled", "plain"];
                const next =
                  order[(order.indexOf(activeBoard.board.background) + 1) % order.length];
                void updateBoardSettings({ background: next });
              }}
              title={`Background: ${activeBoard.board.background}`}
              className="rounded px-1.5 py-1 text-[10px] font-semibold uppercase text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {activeBoard.board.background.slice(0, 4)}
            </button>
            <button
              type="button"
              onClick={() =>
                void updateBoardSettings({
                  theme: activeBoard.board.theme === "dark" ? "light" : "dark",
                })
              }
              title="Toggle Canvas Light/Dark Theme"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {activeBoard.board.theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                void updateBoardSettings({ locked: !activeBoard.board.locked })
              }
              title={activeBoard.board.locked ? "Unlock Board" : "Lock Board"}
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {activeBoard.board.locked ? (
                <Lock className="h-4 w-4 text-amber-600" />
              ) : (
                <Unlock className="h-4 w-4" />
              )}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setSnapToGrid(!snapToGrid)}
          title="Snap to Grid"
          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
            snapToGrid
              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
              : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          SNAP
        </button>
        <button
          type="button"
          onClick={() => setShowMinimap(!showMinimap)}
          title="Toggle Minimap"
          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
            showMinimap
              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
              : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          MAP
        </button>
      </div>
    </aside>
  );
};
