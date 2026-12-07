import { create } from "zustand";
import type { AppSettings, UpdateObjectPatch } from "@shared/contracts/commands";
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
import { aidwApi } from "../services/tauriBridge";

export type NavSection =
  | "canvas"
  | "workspaces"
  | "projects"
  | "templates"
  | "settings";

export interface WorkspaceStore {
  initialized: boolean;
  loading: boolean;
  error: string | null;
  saveStatus: "saved" | "saving" | "dirty";
  lastSavedAt: string | null;
  navSection: NavSection;
  leftPanelCollapsed: boolean;
  rightPanelCollapsed: boolean;
  showNavRail: boolean;
  presentationMode: boolean;

  workspaces: WorkspaceRecord[];
  projects: ProjectRecord[];
  activeWorkspaceId: string;
  activeProjectId: string;
  boards: BoardRecord[];
  activeBoard: BoardSnapshot | null;
  templates: TemplateRecord[];
  settings: AppSettings | null;
  recovery: RecoveryInfo | null;
  selectedIds: string[];
  assetCache: Record<string, { dataUrl?: string | null; base64Data?: string | null; mimeType: string }>;

  activeModal:
    | null
    | "projects"
    | "math"
    | "pdf"
    | "chart"
    | "ai"
    | "settings"
    | "templates";

  bootstrap: () => Promise<void>;
  setNavSection: (section: NavSection) => void;
  setActiveModal: (modal: WorkspaceStore["activeModal"]) => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  toggleNavRail: () => void;
  setPresentationMode: (active: boolean) => void;
  setSelectedIds: (ids: string[]) => void;
  clearError: () => void;

  selectBoard: (boardId: string) => Promise<void>;
  createBoard: (name: string) => Promise<void>;
  duplicateBoard: (boardId: string) => Promise<void>;
  deleteBoard: (boardId: string) => Promise<void>;
  updateBoardSettings: (patch: {
    name?: string;
    background?: BoardBackground;
    theme?: CanvasTheme;
    locked?: boolean;
    viewportX?: number;
    viewportY?: number;
    viewportZoom?: number;
  }) => Promise<void>;

  createObject: (
    obj: Omit<CanvasObject, "id" | "createdAt" | "updatedAt"> & { id?: string },
    label?: string
  ) => Promise<void>;
  updateObjects: (
    updates: Array<{ id: string; patch: UpdateObjectPatch }>,
    label?: string
  ) => Promise<void>;
  deleteSelectedObjects: () => Promise<void>;
  eraseAtPoint: (x: number, y: number, radius: number, partialStrokes: boolean) => Promise<void>;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  groupSelected: () => Promise<void>;
  ungroupSelected: () => Promise<void>;

  createWorkspace: (name: string) => Promise<void>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  createProject: (name: string, description?: string) => Promise<void>;
  openProject: (projectId: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<void>;
  archiveProject: (projectId: string, archived: boolean) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  applyTemplate: (templateId: string) => Promise<void>;
  saveBoardAsTemplate: (name: string, category: string, description: string) => Promise<void>;

  saveNow: () => Promise<void>;
  restoreRecovery: () => Promise<void>;
  dismissRecovery: () => void;
  updateSettings: (settings: AppSettings) => Promise<void>;
  ensureAssetLoaded: (assetId: string) => Promise<void>;
  registerAssetCache: (
    assetId: string,
    entry: { dataUrl?: string | null; base64Data?: string | null; mimeType: string }
  ) => void;
  applyBoardSnapshot: (snapshot: BoardSnapshot) => void;
}

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  initialized: false,
  loading: false,
  error: null,
  saveStatus: "saved",
  lastSavedAt: null,
  navSection: "canvas",
  leftPanelCollapsed: false,
  rightPanelCollapsed: false,
  showNavRail: true,
  presentationMode: false,

  workspaces: [],
  projects: [],
  activeWorkspaceId: "",
  activeProjectId: "",
  boards: [],
  activeBoard: null,
  templates: [],
  settings: null,
  recovery: null,
  selectedIds: [],
  assetCache: {},
  activeModal: null,

  bootstrap: async () => {
    set({ loading: true, error: null });
    try {
      const data = await aidwApi.bootstrap();
      set({
        initialized: true,
        loading: false,
        workspaces: data.workspaces,
        projects: data.projects,
        activeWorkspaceId: data.activeWorkspaceId,
        activeProjectId: data.activeProjectId,
        boards: data.boards,
        activeBoard: data.activeBoard,
        templates: data.templates,
        settings: data.settings,
        recovery: data.recovery,
        lastSavedAt: data.recovery.lastSavedAt ?? new Date().toISOString(),
      });
      // Preload assets on active board
      for (const obj of data.activeBoard.objects) {
        if (
          obj.payload.kind === "image" ||
          obj.payload.kind === "pdf_page" ||
          obj.payload.kind === "media"
        ) {
          void get().ensureAssetLoaded(obj.payload.assetId);
        }
      }
    } catch (err) {
      set({ loading: false, error: String(err) });
    }
  },

  setNavSection: (navSection) => set({ navSection }),
  setActiveModal: (activeModal) => set({ activeModal }),
  toggleLeftPanel: () => set((s) => ({ leftPanelCollapsed: !s.leftPanelCollapsed })),
  toggleRightPanel: () => set((s) => ({ rightPanelCollapsed: !s.rightPanelCollapsed })),
  toggleNavRail: () => set((s) => ({ showNavRail: !s.showNavRail })),
  setPresentationMode: (presentationMode) => set({ presentationMode }),
  setSelectedIds: (selectedIds) => set({ selectedIds }),
  clearError: () => set({ error: null }),

  applyBoardSnapshot: (snapshot) => {
    set((s) => ({
      activeBoard: snapshot,
      boards: s.boards.map((b) => (b.id === snapshot.board.id ? snapshot.board : b)),
      saveStatus: "saved",
      lastSavedAt: new Date().toISOString(),
    }));
  },

  selectBoard: async (boardId) => {
    try {
      const snap = await aidwApi.getBoardSnapshot(boardId);
      set({ activeBoard: snap, selectedIds: [] });
      for (const obj of snap.objects) {
        if (
          obj.payload.kind === "image" ||
          obj.payload.kind === "pdf_page" ||
          obj.payload.kind === "media"
        ) {
          void get().ensureAssetLoaded(obj.payload.assetId);
        }
      }
    } catch (err) {
      set({ error: String(err) });
    }
  },

  createBoard: async (name) => {
    const { activeProjectId } = get();
    if (!activeProjectId) return;
    try {
      const snap = await aidwApi.createBoard(activeProjectId, name);
      set((s) => ({
        boards: [...s.boards, snap.board],
        activeBoard: snap,
        selectedIds: [],
      }));
    } catch (err) {
      set({ error: String(err) });
    }
  },

  duplicateBoard: async (boardId) => {
    try {
      const snap = await aidwApi.duplicateBoard(boardId);
      set((s) => ({
        boards: [...s.boards, snap.board],
        activeBoard: snap,
        selectedIds: [],
      }));
    } catch (err) {
      set({ error: String(err) });
    }
  },

  deleteBoard: async (boardId) => {
    try {
      await aidwApi.deleteBoard(boardId);
      const remaining = get().boards.filter((b) => b.id !== boardId);
      set({ boards: remaining, selectedIds: [] });
      if (remaining.length > 0 && get().activeBoard?.board.id === boardId) {
        await get().selectBoard(remaining[0].id);
      }
    } catch (err) {
      set({ error: String(err) });
    }
  },

  updateBoardSettings: async (patch) => {
    const active = get().activeBoard;
    if (!active) return;
    try {
      const updated = await aidwApi.updateBoardSettings({
        boardId: active.board.id,
        ...patch,
      });
      set((s) => ({
        boards: s.boards.map((b) => (b.id === updated.id ? updated : b)),
        activeBoard: s.activeBoard
          ? { ...s.activeBoard, board: updated }
          : null,
      }));
    } catch (err) {
      set({ error: String(err) });
    }
  },

  createObject: async (obj, label) => {
    const active = get().activeBoard;
    if (!active) return;
    set({ saveStatus: "saving" });
    try {
      const snap = await aidwApi.createCanvasObject(active.board.id, obj, label);
      get().applyBoardSnapshot(snap);
    } catch (err) {
      set({ saveStatus: "dirty", error: String(err) });
    }
  },

  updateObjects: async (updates, label) => {
    const active = get().activeBoard;
    if (!active || updates.length === 0) return;
    set({ saveStatus: "saving" });
    try {
      const snap = await aidwApi.updateCanvasObjects(active.board.id, updates, label);
      get().applyBoardSnapshot(snap);
    } catch (err) {
      set({ saveStatus: "dirty", error: String(err) });
    }
  },

  deleteSelectedObjects: async () => {
    const { activeBoard, selectedIds } = get();
    if (!activeBoard || selectedIds.length === 0) return;
    set({ saveStatus: "saving" });
    try {
      const snap = await aidwApi.deleteCanvasObjects(activeBoard.board.id, selectedIds);
      set({ selectedIds: [] });
      get().applyBoardSnapshot(snap);
    } catch (err) {
      set({ saveStatus: "dirty", error: String(err) });
    }
  },

  eraseAtPoint: async (x, y, radius, partialStrokes) => {
    const active = get().activeBoard;
    if (!active) return;
    try {
      const snap = await aidwApi.eraseAtPoint(
        active.board.id,
        x,
        y,
        radius,
        partialStrokes
      );
      get().applyBoardSnapshot(snap);
    } catch (err) {
      set({ error: String(err) });
    }
  },

  undo: async () => {
    const active = get().activeBoard;
    if (!active) return;
    try {
      const snap = await aidwApi.undoBoardAction(active.board.id);
      set({ selectedIds: [] });
      get().applyBoardSnapshot(snap);
    } catch (err) {
      set({ error: String(err) });
    }
  },

  redo: async () => {
    const active = get().activeBoard;
    if (!active) return;
    try {
      const snap = await aidwApi.redoBoardAction(active.board.id);
      set({ selectedIds: [] });
      get().applyBoardSnapshot(snap);
    } catch (err) {
      set({ error: String(err) });
    }
  },

  groupSelected: async () => {
    const { activeBoard, selectedIds } = get();
    if (!activeBoard || selectedIds.length < 2) return;
    try {
      const snap = await aidwApi.groupCanvasObjects(activeBoard.board.id, selectedIds);
      get().applyBoardSnapshot(snap);
    } catch (err) {
      set({ error: String(err) });
    }
  },

  ungroupSelected: async () => {
    const { activeBoard, selectedIds } = get();
    if (!activeBoard || selectedIds.length === 0) return;
    try {
      const snap = await aidwApi.ungroupCanvasObjects(activeBoard.board.id, selectedIds);
      get().applyBoardSnapshot(snap);
    } catch (err) {
      set({ error: String(err) });
    }
  },

  createWorkspace: async (name) => {
    try {
      const ws = await aidwApi.createWorkspace(name);
      const workspaces = await aidwApi.listWorkspaces();
      set({ workspaces });
      await get().switchWorkspace(ws.id);
    } catch (err) {
      set({ error: String(err) });
    }
  },

  switchWorkspace: async (workspaceId) => {
    try {
      let projects = await aidwApi.listProjects(workspaceId, false);
      if (projects.length === 0) {
        const res = await aidwApi.createProject(workspaceId, "Default Project");
        projects = [res.project];
        set({
          activeWorkspaceId: workspaceId,
          projects,
          activeProjectId: res.project.id,
          boards: res.boards,
          activeBoard: res.activeBoard,
          selectedIds: [],
        });
      } else {
        const res = await aidwApi.openProject(projects[0].id);
        set({
          activeWorkspaceId: workspaceId,
          projects,
          activeProjectId: res.project.id,
          boards: res.boards,
          activeBoard: res.activeBoard,
          selectedIds: [],
        });
      }
    } catch (err) {
      set({ error: String(err) });
    }
  },

  createProject: async (name, description) => {
    const { activeWorkspaceId } = get();
    if (!activeWorkspaceId) return;
    try {
      const res = await aidwApi.createProject(activeWorkspaceId, name, description);
      const projects = await aidwApi.listProjects(activeWorkspaceId, false);
      set({
        projects,
        activeProjectId: res.project.id,
        boards: res.boards,
        activeBoard: res.activeBoard,
        selectedIds: [],
        activeModal: null,
        navSection: "canvas",
      });
    } catch (err) {
      set({ error: String(err) });
    }
  },

  openProject: async (projectId) => {
    try {
      const res = await aidwApi.openProject(projectId);
      set({
        activeProjectId: res.project.id,
        boards: res.boards,
        activeBoard: res.activeBoard,
        selectedIds: [],
        activeModal: null,
        navSection: "canvas",
      });
      for (const obj of res.activeBoard.objects) {
        if (
          obj.payload.kind === "image" ||
          obj.payload.kind === "pdf_page" ||
          obj.payload.kind === "media"
        ) {
          void get().ensureAssetLoaded(obj.payload.assetId);
        }
      }
    } catch (err) {
      set({ error: String(err) });
    }
  },

  duplicateProject: async (projectId) => {
    const { activeWorkspaceId } = get();
    try {
      await aidwApi.duplicateProject(projectId);
      const projects = await aidwApi.listProjects(activeWorkspaceId, false);
      set({ projects });
    } catch (err) {
      set({ error: String(err) });
    }
  },

  archiveProject: async (projectId, archived) => {
    const { activeWorkspaceId } = get();
    try {
      await aidwApi.setProjectArchived(projectId, archived);
      const projects = await aidwApi.listProjects(activeWorkspaceId, false);
      set({ projects });
    } catch (err) {
      set({ error: String(err) });
    }
  },

  deleteProject: async (projectId) => {
    const { activeWorkspaceId, activeProjectId } = get();
    try {
      await aidwApi.deleteProject(projectId);
      const projects = await aidwApi.listProjects(activeWorkspaceId, false);
      set({ projects });
      if (projectId === activeProjectId && projects.length > 0) {
        await get().openProject(projects[0].id);
      }
    } catch (err) {
      set({ error: String(err) });
    }
  },

  applyTemplate: async (templateId) => {
    const { activeProjectId } = get();
    if (!activeProjectId) return;
    try {
      const snap = await aidwApi.applyTemplateToNewBoard(activeProjectId, templateId);
      set((s) => ({
        boards: [...s.boards, snap.board],
        activeBoard: snap,
        selectedIds: [],
        activeModal: null,
        navSection: "canvas",
      }));
    } catch (err) {
      set({ error: String(err) });
    }
  },

  saveBoardAsTemplate: async (name, category, description) => {
    const active = get().activeBoard;
    if (!active) return;
    try {
      const tpl = await aidwApi.saveBoardAsTemplate(
        active.board.id,
        name,
        category,
        description
      );
      set((s) => ({ templates: [...s.templates, tpl] }));
    } catch (err) {
      set({ error: String(err) });
    }
  },

  saveNow: async () => {
    const { activeProjectId } = get();
    if (!activeProjectId) return;
    set({ saveStatus: "saving" });
    try {
      const info = await aidwApi.saveRecoverySnapshot(activeProjectId);
      set({
        saveStatus: "saved",
        lastSavedAt: info.lastSavedAt ?? new Date().toISOString(),
        recovery: info,
      });
    } catch (err) {
      set({ saveStatus: "dirty", error: String(err) });
    }
  },

  restoreRecovery: async () => {
    const { recovery } = get();
    if (!recovery?.projectId) return;
    try {
      const res = await aidwApi.restoreRecoverySnapshot(recovery.projectId);
      set({
        activeProjectId: res.project.id,
        boards: res.boards,
        activeBoard: res.activeBoard,
        recovery: { ...recovery, hasRecovery: false },
      });
    } catch (err) {
      set({ error: String(err) });
    }
  },

  dismissRecovery: () =>
    set((s) => ({
      recovery: s.recovery ? { ...s.recovery, hasRecovery: false } : null,
    })),

  updateSettings: async (settings) => {
    try {
      const saved = await aidwApi.updateAppSettings(settings);
      set({ settings: saved });
    } catch (err) {
      set({ error: String(err) });
    }
  },

  registerAssetCache: (assetId, entry) =>
    set((s) => ({ assetCache: { ...s.assetCache, [assetId]: entry } })),

  ensureAssetLoaded: async (assetId) => {
    if (get().assetCache[assetId]) return;
    try {
      const res = await aidwApi.loadProjectAsset(assetId);
      set((s) => ({
        assetCache: {
          ...s.assetCache,
          [assetId]: {
            dataUrl: res.dataUrl,
            base64Data: res.base64Data,
            mimeType: res.asset.mimeType,
          },
        },
      }));
    } catch {
      // Ignore missing asset silently during background preload
    }
  },
}));
