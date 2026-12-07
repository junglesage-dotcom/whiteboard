import { invoke } from "@tauri-apps/api/core";
import type {
  AiProposalRequest,
  AiProposalResponse,
  AppSettings,
  BootstrapPayload,
  ExportResult,
  ImportAssetResult,
  UpdateObjectPatch,
} from "@shared/contracts/commands";
import type {
  BoardBackground,
  BoardRecord,
  BoardSnapshot,
  CanvasObject,
  CanvasTheme,
  ProjectRecord,
  RecoveryInfo,
  TemplateRecord,
  WorkspaceRecord,
} from "@shared/types/document";

export interface CreateProjectResult {
  project: ProjectRecord;
  boards: BoardRecord[];
  activeBoard: BoardSnapshot;
}

export interface MathPlotSeries {
  xs: number[];
  ys: number[];
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const aidwApi = {
  bootstrap: () => invoke<BootstrapPayload>("bootstrap_app"),

  listWorkspaces: () => invoke<WorkspaceRecord[]>("list_workspaces"),
  createWorkspace: (name: string, description?: string) =>
    invoke<WorkspaceRecord>("create_workspace", { name, description }),
  renameWorkspace: (workspaceId: string, name: string) =>
    invoke<WorkspaceRecord>("rename_workspace", { workspaceId, name }),
  deleteWorkspace: (workspaceId: string) =>
    invoke<void>("delete_workspace", { workspaceId }),

  listProjects: (workspaceId: string, includeArchived = false) =>
    invoke<ProjectRecord[]>("list_projects", { workspaceId, includeArchived }),
  createProject: (workspaceId: string, name: string, description?: string, tags?: string[]) =>
    invoke<CreateProjectResult>("create_project", { workspaceId, name, description, tags }),
  openProject: (projectId: string) =>
    invoke<CreateProjectResult>("open_project", { projectId }),
  renameProject: (projectId: string, name: string) =>
    invoke<ProjectRecord>("rename_project", { projectId, name }),
  duplicateProject: (projectId: string) =>
    invoke<ProjectRecord>("duplicate_project", { projectId }),
  setProjectArchived: (projectId: string, archived: boolean) =>
    invoke<ProjectRecord>("set_project_archived", { projectId, archived }),
  deleteProject: (projectId: string) =>
    invoke<void>("delete_project", { projectId }),

  createBoard: (
    projectId: string,
    name: string,
    background?: BoardBackground,
    theme?: CanvasTheme
  ) => invoke<BoardSnapshot>("create_board", { projectId, name, background, theme }),
  duplicateBoard: (boardId: string) =>
    invoke<BoardSnapshot>("duplicate_board", { boardId }),
  deleteBoard: (boardId: string) =>
    invoke<void>("delete_board", { boardId }),
  getBoardSnapshot: (boardId: string) =>
    invoke<BoardSnapshot>("get_board_snapshot", { boardId }),

  createCanvasObject: (
    boardId: string,
    object: Omit<CanvasObject, "id" | "createdAt" | "updatedAt"> & { id?: string },
    label?: string
  ) => invoke<BoardSnapshot>("create_canvas_object", { req: { boardId, object, label } }),

  updateCanvasObjects: (
    boardId: string,
    updates: Array<{ id: string; patch: UpdateObjectPatch }>,
    label?: string
  ) => invoke<BoardSnapshot>("update_canvas_objects", { req: { boardId, updates, label } }),

  deleteCanvasObjects: (boardId: string, objectIds: string[]) =>
    invoke<BoardSnapshot>("delete_canvas_objects", { boardId, objectIds }),

  eraseAtPoint: (
    boardId: string,
    x: number,
    y: number,
    radius: number,
    partialStrokes: boolean
  ) =>
    invoke<BoardSnapshot>("erase_at_point", {
      boardId,
      x,
      y,
      radius,
      partialStrokes,
    }),

  undoBoardAction: (boardId: string) =>
    invoke<BoardSnapshot>("undo_board_action", { boardId }),
  redoBoardAction: (boardId: string) =>
    invoke<BoardSnapshot>("redo_board_action", { boardId }),

  groupCanvasObjects: (boardId: string, objectIds: string[]) =>
    invoke<BoardSnapshot>("group_canvas_objects", { boardId, objectIds }),
  ungroupCanvasObjects: (boardId: string, objectIds: string[]) =>
    invoke<BoardSnapshot>("ungroup_canvas_objects", { boardId, objectIds }),

  updateBoardSettings: (req: {
    boardId: string;
    name?: string;
    background?: BoardBackground;
    theme?: CanvasTheme;
    locked?: boolean;
    viewportX?: number;
    viewportY?: number;
    viewportZoom?: number;
  }) => invoke<BoardRecord>("update_board_settings", { req }),

  applyTemplateToNewBoard: (projectId: string, templateId: string) =>
    invoke<BoardSnapshot>("apply_template_to_new_board", { projectId, templateId }),
  saveBoardAsTemplate: (
    boardId: string,
    name: string,
    category: string,
    description: string
  ) => invoke<TemplateRecord>("save_board_as_template", { boardId, name, category, description }),

  saveRecoverySnapshot: (projectId: string) =>
    invoke<RecoveryInfo>("save_recovery_snapshot", { projectId }),
  restoreRecoverySnapshot: (projectId: string) =>
    invoke<CreateProjectResult>("restore_recovery_snapshot", { projectId }),

  getAppSettings: () => invoke<AppSettings>("get_app_settings"),
  updateAppSettings: (settings: AppSettings) =>
    invoke<AppSettings>("update_app_settings", { settings }),

  importAssetFile: (projectId: string, filePath: string) =>
    invoke<ImportAssetResult>("import_asset_file", { projectId, filePath }),
  loadProjectAsset: (assetId: string) =>
    invoke<ImportAssetResult>("load_project_asset", { assetId }),

  evaluateMathExpression: (expr: string, xValue?: number) =>
    invoke<number>("evaluate_math_expression", { expr, xValue }),
  sampleMathFunction: (expr: string, xMin: number, xMax: number, samples: number) =>
    invoke<MathPlotSeries>("sample_math_function", { expr, xMin, xMax, samples }),

  requestAiProposal: (req: AiProposalRequest) =>
    invoke<AiProposalResponse>("request_ai_proposal", { req }),
  approveAiProposal: (
    boardId: string,
    objects: AiProposalResponse["proposedObjects"]
  ) => invoke<BoardSnapshot>("approve_ai_proposal", { boardId, objects }),

  exportBoardImageOrPdf: (
    outPath: string,
    format: "png" | "jpeg" | "pdf",
    pngBase64: string
  ) => invoke<ExportResult>("export_board_image_or_pdf", { outPath, format, pngBase64 }),

  exportBoardSvgFile: (boardId: string, outPath: string) =>
    invoke<ExportResult>("export_board_svg_file", { boardId, outPath }),

  exportProjectArchive: (projectId: string, outPath: string) =>
    invoke<ExportResult>("export_project_archive", { projectId, outPath }),

  importProjectArchive: (workspaceId: string, archivePath: string) =>
    invoke<CreateProjectResult>("import_project_archive", { workspaceId, archivePath }),
};
