import React, { useState } from "react";
import { CheckCircle2, ShieldCheck, Sparkles, X } from "lucide-react";
import type { AiProposalRequest, AiProposalResponse } from "@shared/contracts/commands";
import { aidwApi } from "../../services/tauriBridge";
import { useWorkspaceStore } from "../../state/useWorkspaceStore";

export const AiAssistantPanel: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    activeBoard,
    settings,
    applyBoardSnapshot,
  } = useWorkspaceStore();

  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<AiProposalRequest["mode"]>("lesson_outline");
  const [proposal, setProposal] = useState<AiProposalResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (activeModal !== "ai") return null;

  const handleGenerate = async () => {
    if (!activeBoard) return;
    setError(null);
    setBusy(true);
    try {
      const res = await aidwApi.requestAiProposal({
        boardId: activeBoard.board.id,
        prompt,
        mode,
      });
      setProposal(res);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async () => {
    if (!activeBoard || !proposal) return;
    setBusy(true);
    try {
      const snap = await aidwApi.approveAiProposal(
        activeBoard.board.id,
        proposal.proposedObjects
      );
      applyBoardSnapshot(snap);
      setProposal(null);
      setActiveModal(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-600" />
            <h2 className="text-base font-semibold">AI Workspace Assistant</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            User control enforced: proposals never modify the canvas without your explicit approval, and every applied change is undoable.
          </span>
        </div>

        {!settings?.aiEnabled ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
            AI assistance is currently disabled in Settings. Enable it in Settings to generate proposals.
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-medium">Assistance Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as AiProposalRequest["mode"])}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="lesson_outline">Instructional Lesson Outline</option>
                <option value="mind_map">Concept Mind Map</option>
                <option value="flowchart">Process Flowchart</option>
                <option value="math_steps">Mathematics Worked Steps</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-medium">Topic or Prompt</label>
              <textarea
                rows={3}
                placeholder="e.g. Newton's Laws of Motion or Binary Search Tree Traversal"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2.5 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-700">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGenerate()}
                className="rounded-lg bg-violet-600 px-4 py-2 font-medium text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {busy ? "Generating..." : "Preview Proposal"}
              </button>
            </div>

            {proposal && (
              <div className="mt-3 space-y-2 rounded-xl border border-violet-200 bg-violet-50/60 p-3.5 dark:border-violet-900 dark:bg-violet-950/30">
                <div className="font-semibold text-violet-900 dark:text-violet-200">
                  {proposal.summary}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  Provider: {proposal.providerUsed} • {proposal.proposedObjects.length} object(s) staged
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setProposal(null)}
                    className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-200/70 dark:text-slate-300"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleApprove()}
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 font-medium text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Insert to Canvas
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
