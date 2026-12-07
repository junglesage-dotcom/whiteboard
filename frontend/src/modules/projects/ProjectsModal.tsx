import React, { useState } from "react";
import {
  Archive,
  Copy,
  FolderPlus,
  LayoutTemplate,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useWorkspaceStore } from "../../state/useWorkspaceStore";

export const ProjectsModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    workspaces,
    activeWorkspaceId,
    projects,
    activeProjectId,
    templates,
    settings,
    activeBoard,
    createWorkspace,
    switchWorkspace,
    createProject,
    openProject,
    duplicateProject,
    archiveProject,
    deleteProject,
    applyTemplate,
    saveBoardAsTemplate,
    updateSettings,
  } = useWorkspaceStore();

  const [newWsName, setNewWsName] = useState("");
  const [newProjName, setNewProjName] = useState("");
  const [newProjDesc, setNewProjDesc] = useState("");
  const [search, setSearch] = useState("");
  const [tplName, setTplName] = useState("");

  if (
    activeModal !== "projects" &&
    activeModal !== "templates" &&
    activeModal !== "settings"
  ) {
    return null;
  }

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-semibold">
            {activeModal === "projects"
              ? "Workspaces & Projects"
              : activeModal === "templates"
                ? "Board Templates"
                : "Application Settings"}
          </h2>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {activeModal === "projects" && (
            <div className="space-y-6">
              {/* Workspaces */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Workspaces
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="New workspace name..."
                      value={newWsName}
                      onChange={(e) => setNewWsName(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newWsName.trim()) return;
                        void createWorkspace(newWsName.trim());
                        setNewWsName("");
                      }}
                      className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-700"
                    >
                      <FolderPlus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => void switchWorkspace(ws.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        ws.id === activeWorkspaceId
                          ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
                      }`}
                    >
                      {ws.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Create New Project */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <span className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Create New Project
                </span>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    placeholder="Project title..."
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="text"
                    placeholder="Description (optional)"
                    value={newProjDesc}
                    onChange={(e) => setNewProjDesc(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newProjName.trim()) return;
                      void createProject(newProjName.trim(), newProjDesc.trim());
                      setNewProjName("");
                      setNewProjDesc("");
                    }}
                    className="flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    <Plus className="h-3.5 w-3.5" /> Create Project
                  </button>
                </div>
              </div>

              {/* Project List */}
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search projects..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  {filteredProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className={`flex items-center justify-between rounded-xl border p-3 ${
                        proj.id === activeProjectId
                          ? "border-blue-500 bg-blue-50/40 dark:bg-blue-950/30"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void openProject(proj.id)}
                        className="flex-1 text-left"
                      >
                        <div className="text-sm font-semibold">{proj.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {proj.description || "Local AIDW Project"} • Updated{" "}
                          {new Date(proj.updatedAt).toLocaleString()}
                        </div>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void duplicateProject(proj.id)}
                          title="Duplicate Project"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void archiveProject(proj.id, true)}
                          title="Archive Project"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                        {projects.length > 1 && (
                          <button
                            type="button"
                            onClick={() => void deleteProject(proj.id)}
                            title="Delete Project"
                            className="rounded-md p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeModal === "templates" && (
            <div className="space-y-5">
              {activeBoard && (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                  <input
                    type="text"
                    placeholder="Save current board as template name..."
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!tplName.trim()) return;
                      void saveBoardAsTemplate(
                        tplName.trim(),
                        "Custom",
                        "User-saved board template"
                      );
                      setTplName("");
                    }}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                  >
                    Save Current Board
                  </button>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">{tpl.name}</span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {tpl.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {tpl.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void applyTemplate(tpl.id)}
                      className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      <LayoutTemplate className="h-3.5 w-3.5" /> Create Board from Template
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeModal === "settings" && settings && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-slate-200 p-4 space-y-3 dark:border-slate-800">
                <h3 className="text-sm font-semibold">Appearance & Persistence</h3>
                <div className="flex items-center justify-between">
                  <span>Application Theme</span>
                  <select
                    value={settings.appTheme}
                    onChange={(e) =>
                      void updateSettings({
                        ...settings,
                        appTheme: e.target.value as "light" | "dark" | "system",
                      })
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="system">System</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <span>Autosave Recovery Interval (seconds)</span>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={settings.autosaveIntervalSeconds}
                    onChange={(e) =>
                      void updateSettings({
                        ...settings,
                        autosaveIntervalSeconds: Math.max(5, Number(e.target.value)),
                      })
                    }
                    className="w-24 rounded-lg border border-slate-300 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span>Enable Optional AI Assistant</span>
                  <input
                    type="checkbox"
                    checked={settings.aiEnabled}
                    onChange={(e) =>
                      void updateSettings({ ...settings, aiEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-blue-600"
                  />
                </div>

                <div className="pt-2 text-[11px] text-slate-500">
                  Local Storage Directory: <code className="font-mono">{settings.storageDir}</code>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
