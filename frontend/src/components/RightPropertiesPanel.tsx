import React from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Group,
  Italic,
  Layers,
  Lock,
  Trash2,
  Ungroup,
  Unlock,
} from "lucide-react";
import type { LineStyle, ShapeKind } from "@shared/types/document";
import { useToolStore } from "../state/useToolStore";
import { useWorkspaceStore } from "../state/useWorkspaceStore";

export const RightPropertiesPanel: React.FC = () => {
  const {
    activeBoard,
    selectedIds,
    rightPanelCollapsed,
    updateObjects,
    deleteSelectedObjects,
    groupSelected,
    ungroupSelected,
  } = useWorkspaceStore();

  const tool = useToolStore();

  if (rightPanelCollapsed) return null;

  const selectedObjects =
    activeBoard?.objects.filter((o) => selectedIds.includes(o.id)) ?? [];
  const primary = selectedObjects[0];

  const patchSelectedStyle = (patch: Record<string, unknown>, label: string) => {
    if (!selectedObjects.length) return;
    void updateObjects(
      selectedObjects.map((o) => ({ id: o.id, patch: { style: patch } })),
      label
    );
  };

  return (
    <aside className="flex w-64 flex-col gap-4 overflow-y-auto border-l border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
      <div className="flex items-center justify-between">
        <span className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {primary ? `${primary.type.replace("_", " ")} Properties` : "Tool Settings"}
        </span>
        {selectedObjects.length > 0 && (
          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
            {selectedObjects.length} selected
          </span>
        )}
      </div>

      {/* Color & Stroke */}
      <div className="space-y-2.5 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <label className="text-slate-600 dark:text-slate-300">Stroke Color</label>
          <input
            type="color"
            value={primary?.style.strokeColor ?? tool.strokeColor}
            onChange={(e) => {
              if (primary) {
                patchSelectedStyle({ strokeColor: e.target.value }, "Change stroke color");
              } else {
                tool.setStrokeColor(e.target.value);
              }
            }}
            className="h-6 w-9 cursor-pointer rounded border border-slate-300 bg-transparent"
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="text-slate-600 dark:text-slate-300">Fill Color</label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (primary) {
                  patchSelectedStyle({ fillColor: "transparent" }, "Clear fill");
                } else {
                  tool.setFillColor("transparent");
                }
              }}
              className="rounded border border-slate-300 px-1.5 py-0.5 text-[10px] hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              None
            </button>
            <input
              type="color"
              value={
                (primary?.style.fillColor ?? tool.fillColor) === "transparent"
                  ? "#ffffff"
                  : (primary?.style.fillColor ?? tool.fillColor)
              }
              onChange={(e) => {
                if (primary) {
                  patchSelectedStyle({ fillColor: e.target.value }, "Change fill color");
                } else {
                  tool.setFillColor(e.target.value);
                }
              }}
              className="h-6 w-9 cursor-pointer rounded border border-slate-300 bg-transparent"
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-slate-600 dark:text-slate-300">
            <span>Stroke Width</span>
            <span>{primary?.style.strokeWidth ?? tool.strokeWidth}px</span>
          </div>
          <input
            type="range"
            min={1}
            max={24}
            step={0.5}
            value={primary?.style.strokeWidth ?? tool.strokeWidth}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (primary) {
                patchSelectedStyle({ strokeWidth: val }, "Change stroke width");
              } else {
                tool.setStrokeWidth(val);
              }
            }}
            className="w-full accent-blue-600"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between text-slate-600 dark:text-slate-300">
            <span>Opacity</span>
            <span>{Math.round((primary?.style.opacity ?? tool.opacity) * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={primary?.style.opacity ?? tool.opacity}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (primary) {
                patchSelectedStyle({ opacity: val }, "Change opacity");
              } else {
                tool.setOpacity(val);
              }
            }}
            className="w-full accent-blue-600"
          />
        </div>

        <div>
          <span className="mb-1 block text-slate-600 dark:text-slate-300">Line Style</span>
          <div className="grid grid-cols-3 gap-1">
            {(["solid", "dashed", "dotted"] as LineStyle[]).map((ls) => (
              <button
                key={ls}
                type="button"
                onClick={() => {
                  if (primary) {
                    patchSelectedStyle({ lineStyle: ls }, "Change line style");
                  } else {
                    tool.setLineStyle(ls);
                  }
                }}
                className={`rounded border px-1.5 py-1 capitalize ${
                  (primary?.style.lineStyle ?? tool.lineStyle) === ls
                    ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                {ls}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Shape Palette when Shape tool is active */}
      {!primary && tool.activeTool === "shape" && (
        <div className="space-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
          <span className="font-medium text-slate-700 dark:text-slate-200">Shape Variant</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ["rectangle", "Rectangle"],
                ["square", "Square"],
                ["circle", "Circle"],
                ["ellipse", "Ellipse"],
                ["triangle", "Triangle"],
                ["diamond", "Diamond"],
                ["polygon", "Hexagon"],
                ["flowchart_process", "Process"],
                ["flowchart_decision", "Decision"],
                ["flowchart_terminator", "Terminator"],
              ] as Array<[ShapeKind, string]>
            ).map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                onClick={() => tool.setActiveShapeKind(kind)}
                className={`rounded border px-2 py-1 text-left ${
                  tool.activeShapeKind === kind
                    ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Typography Controls for Text / Shapes / Nodes */}
      {(!primary ||
        primary.type === "text" ||
        primary.type === "shape" ||
        primary.type === "diagram_node") && (
        <div className="space-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
          <span className="font-medium text-slate-700 dark:text-slate-200">Typography</span>
          <div className="flex items-center justify-between gap-2">
            <label className="text-slate-600 dark:text-slate-300">Size</label>
            <input
              type="number"
              min={10}
              max={96}
              value={primary?.style.fontSize ?? tool.fontSize}
              onChange={(e) => {
                const fs = Number(e.target.value);
                if (primary) {
                  patchSelectedStyle({ fontSize: fs }, "Change font size");
                } else {
                  tool.setFontSize(fs);
                }
              }}
              className="w-16 rounded border border-slate-300 px-1.5 py-0.5 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => {
                  if (!primary) return;
                  const next = primary.style.fontWeight === "bold" ? "normal" : "bold";
                  patchSelectedStyle({ fontWeight: next }, "Toggle bold");
                }}
                className={`rounded border p-1.5 ${
                  primary?.style.fontWeight === "bold"
                    ? "border-blue-500 bg-blue-50 text-blue-700"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!primary) return;
                  const next = primary.style.fontStyle === "italic" ? "normal" : "italic";
                  patchSelectedStyle({ fontStyle: next }, "Toggle italic");
                }}
                className={`rounded border p-1.5 ${
                  primary?.style.fontStyle === "italic"
                    ? "border-blue-500 bg-blue-50 text-blue-700"
                    : "border-slate-200 dark:border-slate-700"
                }`}
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => patchSelectedStyle({ textAlign: "left" }, "Align left")}
                className="rounded border border-slate-200 p-1.5 dark:border-slate-700"
              >
                <AlignLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => patchSelectedStyle({ textAlign: "center" }, "Align center")}
                className="rounded border border-slate-200 p-1.5 dark:border-slate-700"
              >
                <AlignCenter className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => patchSelectedStyle({ textAlign: "right" }, "Align right")}
                className="rounded border border-slate-200 p-1.5 dark:border-slate-700"
              >
                <AlignRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selection Arrangement & Grouping */}
      {selectedObjects.length > 0 && (
        <div className="space-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
          <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
            <Layers className="h-3.5 w-3.5" />
            <span>Arrangement & Actions</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                const maxZ = Math.max(...(activeBoard?.objects.map((o) => o.zIndex) ?? [0]));
                void updateObjects(
                  selectedObjects.map((o) => ({ id: o.id, patch: { zIndex: maxZ + 1 } })),
                  "Bring to front"
                );
              }}
              className="rounded border border-slate-200 px-2 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Bring Front
            </button>
            <button
              type="button"
              onClick={() => {
                const minZ = Math.min(...(activeBoard?.objects.map((o) => o.zIndex) ?? [1]));
                void updateObjects(
                  selectedObjects.map((o) => ({ id: o.id, patch: { zIndex: minZ - 1 } })),
                  "Send to back"
                );
              }}
              className="rounded border border-slate-200 px-2 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Send Back
            </button>
            {selectedObjects.length >= 2 && (
              <button
                type="button"
                onClick={() => void groupSelected()}
                className="flex items-center justify-center gap-1 rounded border border-slate-200 px-2 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Group className="h-3.5 w-3.5" /> Group
              </button>
            )}
            {selectedObjects.some((o) => o.groupId) && (
              <button
                type="button"
                onClick={() => void ungroupSelected()}
                className="flex items-center justify-center gap-1 rounded border border-slate-200 px-2 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Ungroup className="h-3.5 w-3.5" /> Ungroup
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const nextLock = !primary?.locked;
                void updateObjects(
                  selectedObjects.map((o) => ({ id: o.id, patch: { locked: nextLock } })),
                  nextLock ? "Lock objects" : "Unlock objects"
                );
              }}
              className="flex items-center justify-center gap-1 rounded border border-slate-200 px-2 py-1 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {primary?.locked ? (
                <>
                  <Unlock className="h-3.5 w-3.5" /> Unlock
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" /> Lock
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void deleteSelectedObjects()}
              className="flex items-center justify-center gap-1 rounded border border-red-200 bg-red-50 px-2 py-1 text-red-600 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        </div>
      )}

      {/* Eraser Options */}
      {tool.activeTool === "eraser" && (
        <div className="space-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
          <span className="font-medium text-slate-700 dark:text-slate-200">Eraser Mode</span>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={tool.partialStrokeErase}
              onChange={(e) => tool.setPartialStrokeErase(e.target.checked)}
              className="accent-blue-600"
            />
            <span>Partial stroke erasing</span>
          </label>
          <div>
            <div className="mb-1 flex justify-between">
              <span>Radius</span>
              <span>{tool.eraserRadius}px</span>
            </div>
            <input
              type="range"
              min={6}
              max={48}
              value={tool.eraserRadius}
              onChange={(e) => tool.setEraserRadius(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>
        </div>
      )}
    </aside>
  );
};
