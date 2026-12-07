import React from "react";
import {
  FolderKanban,
  Home,
  LayoutTemplate,
  PenTool,
  Settings,
} from "lucide-react";
import { useWorkspaceStore } from "../state/useWorkspaceStore";

export const NavigationRail: React.FC = () => {
  const { showNavRail, navSection, setNavSection, setActiveModal } = useWorkspaceStore();

  if (!showNavRail) return null;

  const item = (
    label: string,
    icon: React.ReactNode,
    active: boolean,
    onClick: () => void
  ) => (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-[10px] font-medium transition ${
        active
          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  return (
    <nav className="flex w-16 flex-col items-center gap-2 border-r border-slate-200 bg-slate-50 py-3 dark:border-slate-800 dark:bg-slate-950">
      {item(
        "Board",
        <PenTool className="h-4 w-4" />,
        navSection === "canvas",
        () => {
          setNavSection("canvas");
          setActiveModal(null);
        }
      )}
      {item(
        "Projects",
        <FolderKanban className="h-4 w-4" />,
        navSection === "projects",
        () => setActiveModal("projects")
      )}
      {item(
        "Templates",
        <LayoutTemplate className="h-4 w-4" />,
        navSection === "templates",
        () => setActiveModal("templates")
      )}
      {item(
        "Home",
        <Home className="h-4 w-4" />,
        false,
        () => setActiveModal("projects")
      )}

      <div className="mt-auto">
        {item(
          "Settings",
          <Settings className="h-4 w-4" />,
          navSection === "settings",
          () => setActiveModal("settings")
        )}
      </div>
    </nav>
  );
};
