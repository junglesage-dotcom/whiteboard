import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Eye, Sparkles, X } from "lucide-react";
import type Konva from "konva";
import { useWorkspaceStore } from "../../state/useWorkspaceStore";

interface PresentationOverlayProps {
  stageRef: React.RefObject<Konva.Stage>;
}

export const PresentationOverlay: React.FC<PresentationOverlayProps> = ({ stageRef }) => {
  const { presentationMode, setPresentationMode, activeBoard } = useWorkspaceStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [spotlight, setSpotlight] = useState(false);
  const [pointerPos, setPointerPos] = useState({ x: 500, y: 360 });
  const [showNotes, setShowNotes] = useState(true);
  const [slidePreviewUrl, setSlidePreviewUrl] = useState<string>("");

  const frames = useMemo(() => {
    if (!activeBoard) return [];
    return activeBoard.objects
      .filter((o) => o.payload.kind === "frame")
      .sort((a, b) => {
        const ao = a.payload.kind === "frame" ? a.payload.slideOrder : 0;
        const bo = b.payload.kind === "frame" ? b.payload.slideOrder : 0;
        return ao - bo;
      });
  }, [activeBoard]);

  useEffect(() => {
    if (!presentationMode) return;
    setElapsedSec(0);
    setSlideIdx(0);
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [presentationMode]);

  useEffect(() => {
    if (!presentationMode || !stageRef.current) return;
    setSlidePreviewUrl(stageRef.current.toDataURL({ pixelRatio: 1.5 }));
  }, [presentationMode, slideIdx, stageRef]);

  useEffect(() => {
    if (!presentationMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPresentationMode(false);
      if (e.key === "ArrowRight") setSlideIdx((i) => Math.min(Math.max(0, frames.length - 1), i + 1));
      if (e.key === "ArrowLeft") setSlideIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presentationMode, frames.length, setPresentationMode]);

  if (!presentationMode || !activeBoard) return null;

  const currentFrame = frames[slideIdx];
  const notes =
    currentFrame?.payload.kind === "frame"
      ? currentFrame.payload.presenterNotes || "No presenter notes for this slide."
      : "Showing full active board view. Add Slide Frames to structure multi-slide presentations.";

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const secs = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white"
      onMouseMove={(e) => setPointerPos({ x: e.clientX, y: e.clientY })}
    >
      <div className="flex h-12 items-center justify-between border-b border-slate-800 px-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold">
            Presenting: {activeBoard.board.name}
          </span>
          <span className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
            {frames.length > 0 ? `Slide ${slideIdx + 1} / ${frames.length}` : "Board View"}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 font-mono">
            <Clock className="h-3.5 w-3.5 text-emerald-400" />
            {mins}:{secs}
          </span>
          <button
            type="button"
            onClick={() => setSpotlight((s) => !s)}
            className={`flex items-center gap-1 rounded px-2.5 py-1 ${
              spotlight ? "bg-amber-600 text-white" : "bg-slate-800 text-slate-200"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Spotlight
          </button>
          <button
            type="button"
            onClick={() => setShowNotes((s) => !s)}
            className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1"
          >
            <Eye className="h-3.5 w-3.5" /> Notes
          </button>
          <button
            type="button"
            onClick={() => setPresentationMode(false)}
            className="flex items-center gap-1 rounded bg-red-600 px-3 py-1 font-medium hover:bg-red-700"
          >
            <X className="h-3.5 w-3.5" /> Exit
          </button>
        </div>
      </div>

      <div className="relative flex flex-1 overflow-hidden">
        <div className="relative flex flex-1 items-center justify-center bg-slate-900 p-6">
          {slidePreviewUrl && (
            <img
              src={slidePreviewUrl}
              alt="Presentation Board"
              className="max-h-full max-w-full rounded-xl border border-slate-700 bg-white shadow-2xl"
            />
          )}
          {spotlight && (
            <div
              className="pointer-events-none fixed inset-0 z-10"
              style={{
                background: `radial-gradient(circle 130px at ${pointerPos.x}px ${pointerPos.y}px, transparent 0%, rgba(2, 6, 23, 0.78) 100%)`,
              }}
            />
          )}
        </div>

        {showNotes && (
          <aside className="w-72 border-l border-slate-800 bg-slate-950 p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Presenter Notes
            </h3>
            <p className="text-sm leading-relaxed text-slate-200">{notes}</p>
          </aside>
        )}
      </div>

      {frames.length > 1 && (
        <div className="flex h-12 items-center justify-center gap-4 border-t border-slate-800">
          <button
            type="button"
            disabled={slideIdx === 0}
            onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
            className="flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1 text-xs disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>
          <button
            type="button"
            disabled={slideIdx >= frames.length - 1}
            onClick={() => setSlideIdx((i) => Math.min(frames.length - 1, i + 1))}
            className="flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1 text-xs disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
