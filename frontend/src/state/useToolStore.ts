import { create } from "zustand";
import type { LineStyle, ShapeKind, StrokeTool } from "@shared/types/document";

export type ActiveTool =
  | "select"
  | "pan"
  | "pen"
  | "pencil"
  | "brush"
  | "marker"
  | "highlighter"
  | "laser"
  | "eraser"
  | "line"
  | "arrow"
  | "shape"
  | "connector"
  | "text"
  | "frame"
  | "annotation";

export interface ToolState {
  activeTool: ActiveTool;
  activeShapeKind: ShapeKind;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
  lineStyle: LineStyle;
  fontSize: number;
  textColor: string;
  eraserRadius: number;
  partialStrokeErase: boolean;
  snapToGrid: boolean;
  gridSize: number;
  showMinimap: boolean;
  setActiveTool: (tool: ActiveTool) => void;
  setActiveShapeKind: (kind: ShapeKind) => void;
  setStrokeColor: (color: string) => void;
  setFillColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setOpacity: (opacity: number) => void;
  setLineStyle: (style: LineStyle) => void;
  setFontSize: (size: number) => void;
  setTextColor: (color: string) => void;
  setEraserRadius: (radius: number) => void;
  setPartialStrokeErase: (partial: boolean) => void;
  setSnapToGrid: (snap: boolean) => void;
  setShowMinimap: (show: boolean) => void;
}

export function isDrawingTool(tool: ActiveTool): tool is StrokeTool {
  return (
    tool === "pen" ||
    tool === "pencil" ||
    tool === "brush" ||
    tool === "marker" ||
    tool === "highlighter" ||
    tool === "line" ||
    tool === "arrow"
  );
}

export const useToolStore = create<ToolState>((set) => ({
  activeTool: "pen",
  activeShapeKind: "rectangle",
  strokeColor: "#1e293b",
  fillColor: "transparent",
  strokeWidth: 3,
  opacity: 1,
  lineStyle: "solid",
  fontSize: 20,
  textColor: "#0f172a",
  eraserRadius: 16,
  partialStrokeErase: true,
  snapToGrid: false,
  gridSize: 24,
  showMinimap: true,

  setActiveTool: (activeTool) => set({ activeTool }),
  setActiveShapeKind: (activeShapeKind) => set({ activeShapeKind, activeTool: "shape" }),
  setStrokeColor: (strokeColor) => set({ strokeColor }),
  setFillColor: (fillColor) => set({ fillColor }),
  setStrokeWidth: (strokeWidth) => set({ strokeWidth }),
  setOpacity: (opacity) => set({ opacity }),
  setLineStyle: (lineStyle) => set({ lineStyle }),
  setFontSize: (fontSize) => set({ fontSize }),
  setTextColor: (textColor) => set({ textColor }),
  setEraserRadius: (eraserRadius) => set({ eraserRadius }),
  setPartialStrokeErase: (partialStrokeErase) => set({ partialStrokeErase }),
  setSnapToGrid: (snapToGrid) => set({ snapToGrid }),
  setShowMinimap: (showMinimap) => set({ showMinimap }),
}));
