import React, { useState } from "react";
import { BarChart3, Plus, X } from "lucide-react";
import { useWorkspaceStore } from "../../state/useWorkspaceStore";

export const ChartBuilderModal: React.FC = () => {
  const { activeModal, setActiveModal, activeBoard, createObject } = useWorkspaceStore();

  const [title, setTitle] = useState("Quarterly Results");
  const [chartType, setChartType] = useState<"bar" | "line" | "area">("bar");
  const [labelsInput, setLabelsInput] = useState("Q1, Q2, Q3, Q4");
  const [valuesInput, setValuesInput] = useState("42, 68, 55, 89");
  const [seriesColor, setSeriesColor] = useState("#2563eb");

  if (activeModal !== "chart") return null;

  const handleInsert = async () => {
    if (!activeBoard) return;
    const labels = labelsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const values = valuesInput
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n));

    await createObject(
      {
        boardId: activeBoard.board.id,
        type: "chart",
        x: 200,
        y: 160,
        width: 440,
        height: 280,
        rotation: 0,
        zIndex: (activeBoard.objects.length || 0) + 1,
        visible: true,
        locked: false,
        style: {
          strokeColor: "#cbd5e1",
          fillColor: "#ffffff",
          strokeWidth: 1.5,
          opacity: 1,
          lineStyle: "solid",
          fontSize: 14,
          fontFamily: "Inter, sans-serif",
          fontWeight: "normal",
          fontStyle: "normal",
          textAlign: "left",
          textColor: "#0f172a",
        },
        payload: {
          kind: "chart",
          chartType,
          title: title.trim() || "Chart",
          labels: labels.length ? labels : ["A", "B", "C"],
          series: [
            {
              name: "Series 1",
              values: values.length ? values : [10, 20, 15],
              color: seriesColor,
            },
          ],
        },
      },
      `Insert ${chartType} chart`
    );
    setActiveModal(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold">Insert Statistical Chart</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Chart Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="mb-1 block font-medium">Type</label>
              <select
                value={chartType}
                onChange={(e) => setChartType(e.target.value as "bar" | "line" | "area")}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="bar">Bar Chart</option>
                <option value="line">Line Chart</option>
                <option value="area">Area Chart</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Bar Color</label>
              <input
                type="color"
                value={seriesColor}
                onChange={(e) => setSeriesColor(e.target.value)}
                className="h-8 w-14 rounded border border-slate-300 bg-transparent"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Categories (comma-separated)</label>
            <input
              type="text"
              value={labelsInput}
              onChange={(e) => setLabelsInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium">Values (comma-separated)</label>
            <input
              type="text"
              value={valuesInput}
              onChange={(e) => setValuesInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => void handleInsert()}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Chart to Board
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
