use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::commands::canvas::build_board_snapshot;
use crate::core::canvas::{BoardBackground, BoardRecord, BoardSnapshot, CanvasTheme};
use crate::core::projects::{ProjectRecord, TemplateRecord, WorkspaceRecord};
use crate::core::storage::{AppSettings, RecoveryInfo, StorageEngine};
use crate::state::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapPayload {
    pub workspaces: Vec<WorkspaceRecord>,
    pub projects: Vec<ProjectRecord>,
    pub active_workspace_id: String,
    pub active_project_id: String,
    pub boards: Vec<BoardRecord>,
    pub active_board: BoardSnapshot,
    pub templates: Vec<TemplateRecord>,
    pub settings: AppSettings,
    pub recovery: RecoveryInfo,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateProjectResult {
    pub project: ProjectRecord,
    pub boards: Vec<BoardRecord>,
    pub active_board: BoardSnapshot,
}

#[tauri::command]
pub fn bootstrap_app(state: State<'_, AppState>) -> Result<BootstrapPayload, String> {
    let (workspaces, projects, active_ws_id, active_proj_id, boards, first_board_id, templates, settings, recovery) = {
        let storage = state
            .storage
            .lock()
            .map_err(|_| "Storage lock poisoned".to_string())?;
        let workspaces = storage.list_workspaces().map_err(String::from)?;
        let active_ws_id = workspaces
            .first()
            .map(|w| w.id.clone())
            .ok_or_else(|| "No workspace available".to_string())?;
        let mut projects = storage
            .list_projects(&active_ws_id, false)
            .map_err(String::from)?;
        if projects.is_empty() {
            let (proj, _) = storage
                .create_project(&active_ws_id, "Untitled Project", "", &[])
                .map_err(String::from)?;
            projects.push(proj);
        }
        let active_proj_id = projects[0].id.clone();
        let mut boards = storage.list_boards(&active_proj_id).map_err(String::from)?;
        if boards.is_empty() {
            let b = storage
                .create_board(&active_proj_id, "Board 1", BoardBackground::Grid, CanvasTheme::Light)
                .map_err(String::from)?;
            boards.push(b);
        }
        let first_board_id = boards[0].id.clone();
        let templates = storage.list_templates().map_err(String::from)?;
        let settings = storage.load_settings().map_err(String::from)?;
        let recovery = storage.get_latest_recovery_info().map_err(String::from)?;
        (
            workspaces,
            projects,
            active_ws_id,
            active_proj_id,
            boards,
            first_board_id,
            templates,
            settings,
            recovery,
        )
    };

    let active_board = build_board_snapshot(&state, &first_board_id).map_err(String::from)?;

    Ok(BootstrapPayload {
        workspaces,
        projects,
        active_workspace_id: active_ws_id,
        active_project_id: active_proj_id,
        boards,
        active_board,
        templates,
        settings,
        recovery,
    })
}

#[tauri::command]
pub fn list_workspaces(state: State<'_, AppState>) -> Result<Vec<WorkspaceRecord>, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.list_workspaces().map_err(Into::into)
}

#[tauri::command]
pub fn create_workspace(
    state: State<'_, AppState>,
    name: String,
    description: Option<String>,
) -> Result<WorkspaceRecord, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage
        .create_workspace(&name, description.as_deref().unwrap_or(""))
        .map_err(Into::into)
}

#[tauri::command]
pub fn rename_workspace(
    state: State<'_, AppState>,
    workspace_id: String,
    name: String,
) -> Result<WorkspaceRecord, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.rename_workspace(&workspace_id, &name).map_err(Into::into)
}

#[tauri::command]
pub fn delete_workspace(state: State<'_, AppState>, workspace_id: String) -> Result<(), String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.delete_workspace(&workspace_id).map_err(Into::into)
}

#[tauri::command]
pub fn list_projects(
    state: State<'_, AppState>,
    workspace_id: String,
    include_archived: Option<bool>,
) -> Result<Vec<ProjectRecord>, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage
        .list_projects(&workspace_id, include_archived.unwrap_or(false))
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_project(
    state: State<'_, AppState>,
    workspace_id: String,
    name: String,
    description: Option<String>,
    tags: Option<Vec<String>>,
) -> Result<CreateProjectResult, String> {
    let (project, board) = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        storage
            .create_project(
                &workspace_id,
                &name,
                description.as_deref().unwrap_or(""),
                &tags.unwrap_or_default(),
            )
            .map_err(String::from)?
    };
    let active_board = build_board_snapshot(&state, &board.id).map_err(String::from)?;
    Ok(CreateProjectResult {
        project,
        boards: vec![board],
        active_board,
    })
}

#[tauri::command]
pub fn open_project(state: State<'_, AppState>, project_id: String) -> Result<CreateProjectResult, String> {
    let (project, boards) = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        let project = storage.get_project(&project_id).map_err(String::from)?;
        let mut boards = storage.list_boards(&project_id).map_err(String::from)?;
        if boards.is_empty() {
            let b = storage
                .create_board(&project_id, "Board 1", BoardBackground::Grid, CanvasTheme::Light)
                .map_err(String::from)?;
            boards.push(b);
        }
        (project, boards)
    };
    let active_board = build_board_snapshot(&state, &boards[0].id).map_err(String::from)?;
    Ok(CreateProjectResult {
        project,
        boards,
        active_board,
    })
}

#[tauri::command]
pub fn rename_project(
    state: State<'_, AppState>,
    project_id: String,
    name: String,
) -> Result<ProjectRecord, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.rename_project(&project_id, &name).map_err(Into::into)
}

#[tauri::command]
pub fn duplicate_project(state: State<'_, AppState>, project_id: String) -> Result<ProjectRecord, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.duplicate_project(&project_id).map_err(Into::into)
}

#[tauri::command]
pub fn set_project_archived(
    state: State<'_, AppState>,
    project_id: String,
    archived: bool,
) -> Result<ProjectRecord, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.set_project_archived(&project_id, archived).map_err(Into::into)
}

#[tauri::command]
pub fn delete_project(state: State<'_, AppState>, project_id: String) -> Result<(), String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.delete_project(&project_id).map_err(Into::into)
}

#[tauri::command]
pub fn create_board(
    state: State<'_, AppState>,
    project_id: String,
    name: String,
    background: Option<BoardBackground>,
    theme: Option<CanvasTheme>,
) -> Result<BoardSnapshot, String> {
    let board = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        storage
            .create_board(
                &project_id,
                &name,
                background.unwrap_or(BoardBackground::Grid),
                theme.unwrap_or(CanvasTheme::Light),
            )
            .map_err(String::from)?
    };
    build_board_snapshot(&state, &board.id).map_err(Into::into)
}

#[tauri::command]
pub fn duplicate_board(state: State<'_, AppState>, board_id: String) -> Result<BoardSnapshot, String> {
    let board = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        storage.duplicate_board(&board_id).map_err(String::from)?
    };
    build_board_snapshot(&state, &board.id).map_err(Into::into)
}

#[tauri::command]
pub fn delete_board(state: State<'_, AppState>, board_id: String) -> Result<(), String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.delete_board(&board_id).map_err(Into::into)
}

#[tauri::command]
pub fn apply_template_to_new_board(
    state: State<'_, AppState>,
    project_id: String,
    template_id: String,
) -> Result<BoardSnapshot, String> {
    let board_id = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        let templates = storage.list_templates().map_err(String::from)?;
        let tpl = templates
            .into_iter()
            .find(|t| t.id == template_id)
            .ok_or_else(|| format!("Template {template_id} not found"))?;
        let board = storage
            .create_board(&project_id, &tpl.name, tpl.background, CanvasTheme::Light)
            .map_err(String::from)?;
        let now = StorageEngine::now_iso();
        for mut obj in tpl.objects {
            obj.id = uuid::Uuid::new_v4().to_string();
            obj.board_id = board.id.clone();
            obj.created_at = now.clone();
            obj.updated_at = now.clone();
            storage.insert_object(&obj).map_err(String::from)?;
        }
        board.id
    };
    build_board_snapshot(&state, &board_id).map_err(Into::into)
}

#[tauri::command]
pub fn save_board_as_template(
    state: State<'_, AppState>,
    board_id: String,
    name: String,
    category: String,
    description: String,
) -> Result<TemplateRecord, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage
        .save_custom_template(&name, &category, &description, &board_id)
        .map_err(Into::into)
}

#[tauri::command]
pub fn save_recovery_snapshot(
    app: AppHandle,
    state: State<'_, AppState>,
    project_id: String,
) -> Result<RecoveryInfo, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let info = storage
        .create_recovery_snapshot(&project_id)
        .map_err(String::from)?;
    let _ = app.emit("aidw://autosave-complete", &info);
    Ok(info)
}

#[tauri::command]
pub fn restore_recovery_snapshot(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<CreateProjectResult, String> {
    {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        storage
            .restore_latest_recovery(&project_id)
            .map_err(String::from)?;
    }
    open_project(state, project_id)
}

#[tauri::command]
pub fn get_app_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.load_settings().map_err(Into::into)
}

#[tauri::command]
pub fn update_app_settings(
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<AppSettings, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    storage.save_settings(&settings).map_err(String::from)?;
    Ok(settings)
}
