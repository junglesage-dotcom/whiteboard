import React, { useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { FileUp, Layers, X } from "lucide-react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { aidwApi } from "../../services/tauriBridge";
import { useWorkspaceStore } from "../../state/useWorkspaceStore";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface RenderedPage {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export const PdfAnnotatorModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    activeProjectId,
    activeBoard,
    createObject,
    registerAssetCache,
  } = useWorkspaceStore();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [pdfAssetId, setPdfAssetId] = useState("");
  const [pages, setPages] = useState<RenderedPage[]>([]);

  if (activeModal !== "pdf") return null;

  const handleChoosePdf = async () => {
    if (!activeProjectId) return;
    setError(null);
    const path = await openDialog({
      multiple: false,
      filters: [{ name: "PDF Documents", extensions: ["pdf"] }],
    });
    if (typeof path !== "string") return;

    setLoading(true);
    try {
      const imported = await aidwApi.importAssetFile(activeProjectId, path);
      setFileName(imported.asset.fileName);
      setPdfAssetId(imported.asset.id);
      if (!imported.base64Data) {
        throw new Error("Could not read PDF binary data");
      }
      const binary = atob(imported.base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const rendered: RenderedPage[] = [];
      const maxPages = Math.min(doc.numPages, 12);
      for (let p = 1; p <= maxPages; p++) {
        const page = await doc.getPage(p);
        const viewport = page.getViewport({ scale: 1.4 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
          rendered.push({
            pageNumber: p,
            dataUrl: canvas.toDataURL("image/png"),
            width: viewport.width,
            height: viewport.height,
          });
        }
      }
      setPages(rendered);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleInsertPageToBoard = async (page: RenderedPage) => {
    if (!activeBoard || !activeProjectId) return;
    const pageAssetKey = `${pdfAssetId}-page-${page.pageNumber}`;
    registerAssetCache(pageAssetKey, {
      dataUrl: page.dataUrl,
      mimeType: "image/png",
    });
    // Also register under pdfAssetId for quick fallback
    registerAssetCache(pdfAssetId, {
      dataUrl: page.dataUrl,
      mimeType: "image/png",
    });

    await createObject(
      {
        boardId: activeBoard.board.id,
        type: "pdf_page",
        x: 120 + (page.pageNumber - 1) * 40,
        y: 100 + (page.pageNumber - 1) * 30,
        width: Math.min(680, page.width * 0.75),
        height: Math.min(880, page.height * 0.75),
        rotation: 0,
        zIndex: (activeBoard.objects.length || 0) + 1,
        visible: true,
        locked: false,
        style: {
          strokeColor: "#cbd5e1",
          fillColor: "#ffffff",
          strokeWidth: 1,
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
          kind: "pdf_page",
          assetId: pdfAssetId,
          fileName,
          pageNumber: page.pageNumber,
          totalPages: pages.length,
        },
      },
      `Insert PDF page ${page.pageNumber}`
    );
    setActiveModal(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold">PDF Document Import & Annotation</h2>
            <p className="text-xs text-slate-500">
              Imported PDFs are preserved in project storage; annotations remain editable on separate canvas layers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <button
            type="button"
            onClick={() => void handleChoosePdf()}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 py-6 text-sm font-medium text-slate-700 hover:border-blue-500 hover:bg-blue-50/40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-blue-950/20"
          >
            <FileUp className="h-5 w-5 text-blue-600" />
            <span>{loading ? "Rendering PDF pages..." : "Select PDF File from Computer"}</span>
          </button>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {pages.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                <span>
                  {fileName} — {pages.length} rendered page(s)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {pages.map((pg) => (
                  <div
                    key={pg.pageNumber}
                    className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <img
                      src={pg.dataUrl}
                      alt={`Page ${pg.pageNumber}`}
                      className="h-44 w-full object-contain bg-white p-2"
                    />
                    <div className="flex items-center justify-between p-2">
                      <span className="text-xs font-medium">Page {pg.pageNumber}</span>
                      <button
                        type="button"
                        onClick={() => void handleInsertPageToBoard(pg)}
                        className="flex items-center gap-1 rounded-md bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-700"
                      >
                        <Layers className="h-3 w-3" /> Place on Board
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
