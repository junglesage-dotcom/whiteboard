import React, { useState } from "react";
import { Calculator, FunctionSquare, Plus, Sigma, X } from "lucide-react";
import { aidwApi } from "../../services/tauriBridge";
import { useWorkspaceStore } from "../../state/useWorkspaceStore";
import { renderLatexToHtml } from "../../tools/mathUtils";

export const MathWorkspaceModal: React.FC = () => {
  const { activeModal, setActiveModal, activeBoard, createObject } = useWorkspaceStore();

  const [tab, setTab] = useState<"equation" | "calculator" | "graph">("equation");
  const [latex, setLatex] = useState(
    "\\int_{0}^{\\pi} \\sin(x)\\,dx = 2"
  );
  const [calcExpr, setCalcExpr] = useState("sqrt(144) + 3 * sin(pi / 2)");
  const [calcResult, setCalcResult] = useState<string>("");
  const [graphExpr, setGraphExpr] = useState("sin(x) * x / 3");
  const [graphPoints, setGraphPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [mathError, setMathError] = useState<string | null>(null);

  if (activeModal !== "math") return null;

  const symbols = [
    ["\\frac{a}{b}", "Fraction"],
    ["x^{2}", "Power"],
    ["\\sqrt{x}", "Sqrt"],
    ["\\int_{a}^{b}", "Integral"],
    ["\\sum_{i=1}^{n}", "Sum"],
    ["\\lim_{x \\to \\infty}", "Limit"],
    ["\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}", "Matrix"],
    ["\\alpha, \\beta, \\theta, \\pi", "Greek"],
  ];

  const handleEvaluate = async () => {
    setMathError(null);
    try {
      const val = await aidwApi.evaluateMathExpression(calcExpr);
      setCalcResult(String(val));
    } catch (err) {
      setMathError(String(err));
    }
  };

  const handleSampleGraph = async () => {
    setMathError(null);
    try {
      const series = await aidwApi.sampleMathFunction(graphExpr, -6, 6, 48);
      const pts = series.xs.map((x, idx) => ({ x, y: series.ys[idx] }));
      setGraphPoints(pts);
    } catch (err) {
      setMathError(String(err));
    }
  };

  const handleInsertEquation = async () => {
    if (!activeBoard) return;
    await createObject(
      {
        boardId: activeBoard.board.id,
        type: "math",
        x: 180,
        y: 160,
        width: 420,
        height: 100,
        rotation: 0,
        zIndex: (activeBoard.objects.length || 0) + 1,
        visible: true,
        locked: false,
        style: {
          strokeColor: "#3b82f6",
          fillColor: "#eff6ff",
          strokeWidth: 1.5,
          opacity: 1,
          lineStyle: "solid",
          fontSize: 18,
          fontFamily: "Cambria Math, serif",
          fontWeight: "normal",
          fontStyle: "normal",
          textAlign: "center",
          textColor: "#0f172a",
        },
        payload: {
          kind: "math",
          latex,
          displayMode: true,
        },
      },
      "Insert math equation"
    );
    setActiveModal(null);
  };

  const handleInsertGraph = async () => {
    if (!activeBoard || graphPoints.length < 2) return;
    const minY = Math.min(...graphPoints.map((p) => p.y), -1);
    const maxY = Math.max(...graphPoints.map((p) => p.y), 1);
    const spanY = Math.max(1e-3, maxY - minY);
    const width = 480;
    const height = 260;

    const flat: number[] = [];
    for (const pt of graphPoints) {
      const px = ((pt.x + 6) / 12) * width;
      const py = height - ((pt.y - minY) / spanY) * height;
      flat.push(px, py);
    }

    await createObject(
      {
        boardId: activeBoard.board.id,
        type: "stroke",
        x: 180,
        y: 180,
        width,
        height,
        rotation: 0,
        zIndex: (activeBoard.objects.length || 0) + 1,
        visible: true,
        locked: false,
        style: {
          strokeColor: "#2563eb",
          fillColor: "transparent",
          strokeWidth: 3,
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
          kind: "stroke",
          tool: "pen",
          points: flat,
          smoothing: 0.4,
        },
      },
      `Plot y = ${graphExpr}`
    );
    setActiveModal(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sigma className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold">Mathematics & Scientific Workspace</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-slate-200 px-5 py-2 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab("equation")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === "equation" ? "bg-blue-600 text-white" : "hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Sigma className="h-3.5 w-3.5" /> Equation Editor (KaTeX)
          </button>
          <button
            type="button"
            onClick={() => setTab("calculator")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === "calculator" ? "bg-blue-600 text-white" : "hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Calculator className="h-3.5 w-3.5" /> Scientific Calculator
          </button>
          <button
            type="button"
            onClick={() => setTab("graph")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === "graph" ? "bg-blue-600 text-white" : "hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <FunctionSquare className="h-3.5 w-3.5" /> Function Grapher
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {mathError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
              {mathError}
            </div>
          )}

          {tab === "equation" && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {symbols.map(([snippet, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setLatex((prev) => `${prev} ${snippet}`)}
                    className="rounded-md border border-slate-200 px-2 py-1 text-xs hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={latex}
                onChange={(e) => setLatex(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-900">
                <div
                  dangerouslySetInnerHTML={{
                    __html: renderLatexToHtml(latex, true),
                  }}
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleInsertEquation()}
                  className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Insert Equation to Board
                </button>
              </div>
            </div>
          )}

          {tab === "calculator" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Evaluated securely in the Rust backend (`+ - * / ^ sin cos tan sqrt abs ln log exp pi e`).
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={calcExpr}
                  onChange={(e) => setCalcExpr(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => void handleEvaluate()}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Evaluate
                </button>
              </div>
              {calcResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-mono text-lg font-bold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                  = {calcResult}
                </div>
              )}
            </div>
          )}

          {tab === "graph" && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs">y =</span>
                <input
                  type="text"
                  value={graphExpr}
                  onChange={(e) => setGraphExpr(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => void handleSampleGraph()}
                  className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-medium text-white hover:bg-slate-700"
                >
                  Preview Plot
                </button>
              </div>
              {graphPoints.length > 0 && (
                <>
                  <svg
                    viewBox="-6 -4 12 8"
                    className="h-52 w-full rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <line x1="-6" y1="0" x2="6" y2="0" stroke="#94a3b8" strokeWidth="0.05" />
                    <line x1="0" y1="-4" x2="0" y2="4" stroke="#94a3b8" strokeWidth="0.05" />
                    <polyline
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="0.12"
                      points={graphPoints.map((p) => `${p.x},${-p.y}`).join(" ")}
                    />
                  </svg>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleInsertGraph()}
                      className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      <Plus className="h-3.5 w-3.5" /> Plot Curve onto Board
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
