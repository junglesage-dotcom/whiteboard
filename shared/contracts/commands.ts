import type {
  AppTheme,
  AssetRecord,
  BoardRecord,
  BoardSnapshot,
  CanvasObject,
  ProjectRecord,
  RecoveryInfo,
  TemplateRecord,
  WorkspaceRecord,
} from "../types/document";

export interface AppSettings {
  appTheme: AppTheme;
  accentColor: string;
  autosaveIntervalSeconds: number;
  aiEnabled: boolean;
  aiProvider: "offline_assistant" | "ollama" | "openai_compatible";
  aiEndpoint?: string | null;
  aiModel?: string | null;
  storageDir: string;
}

export interface CreateObjectInput {
  boardId: string;
  object: Omit<CanvasObject, "id" | "createdAt" | "updatedAt"> & { id?: string };
  label?: string;
}

export interface UpdateObjectPatch {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
  zIndex?: number;
  visible?: boolean;
  locked?: boolean;
  groupId?: string | null;
  style?: Partial<CanvasObject["style"]>;
  payload?: CanvasObject["payload"];
}

export interface UpdateObjectsInput {
  boardId: string;
  updates: Array<{ id: string; patch: UpdateObjectPatch }>;
  label?: string;
}

export interface AiProposalRequest {
  boardId: string;
  prompt: string;
  mode: "lesson_outline" | "mind_map" | "flowchart" | "summary" | "math_steps";
  selectedObjectIds?: string[];
}

export interface AiProposalResponse {
  proposalId: string;
  summary: string;
  providerUsed: string;
  requiresApproval: true;
  proposedObjects: Array<Omit<CanvasObject, "id" | "createdAt" | "updatedAt">>;
}

export interface ExportResult {
  filePath: string;
  format: "png" | "jpeg" | "pdf" | "svg" | "aidw";
  byteSize: number;
}

export interface BootstrapPayload {
  workspaces: WorkspaceRecord[];
  projects: ProjectRecord[];
  activeWorkspaceId: string;
  activeProjectId: string;
  boards: BoardRecord[];
  activeBoard: BoardSnapshot;
  templates: TemplateRecord[];
  settings: AppSettings;
  recovery: RecoveryInfo;
}

export interface ImportAssetResult {
  asset: AssetRecord;
  dataUrl?: string | null;
  base64Data?: string | null;
}
