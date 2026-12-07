use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;
use std::path::Path;
use tauri::{AppHandle, Emitter, State};

use crate::commands::projects::{open_project, CreateProjectResult};
use crate::core::canvas::CanvasTheme;
use crate::core::documents::{
    export_board_svg, write_png_bytes_as_pdf, write_png_or_jpeg_bytes,
};
use crate::state::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResult {
    pub file_path: String,
    pub format: String,
    pub byte_size: u64,
}

#[tauri::command]
pub fn export_board_image_or_pdf(
    app: AppHandle,
    out_path: String,
    format: String,
    png_base64: String,
) -> Result<ExportResult, String> {
    let clean_b64 = png_base64
        .strip_prefix("data:image/png;base64,")
        .unwrap_or(&png_base64);
    let png_bytes = STANDARD
        .decode(clean_b64)
        .map_err(|e| format!("Invalid PNG payload: {e}"))?;
    let path = Path::new(&out_path);

    let byte_size = match format.as_str() {
        "png" => write_png_or_jpeg_bytes(&png_bytes, path, false).map_err(String::from)?,
        "jpeg" | "jpg" => write_png_or_jpeg_bytes(&png_bytes, path, true).map_err(String::from)?,
        "pdf" => write_png_bytes_as_pdf(&png_bytes, path).map_err(String::from)?,
        other => return Err(format!("Unsupported raster/PDF export format: {other}")),
    };

    let result = ExportResult {
        file_path: out_path,
        format,
        byte_size,
    };
    let _ = app.emit("aidw://export-complete", &result);
    Ok(result)
}

#[tauri::command]
pub fn export_board_svg_file(
    app: AppHandle,
    state: State<'_, AppState>,
    board_id: String,
    out_path: String,
) -> Result<ExportResult, String> {
    let svg = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        let board = storage.get_board(&board_id).map_err(String::from)?;
        let objects = storage.list_board_objects(&board_id).map_err(String::from)?;
        let bg = match board.theme {
            CanvasTheme::Dark => "#0f172a",
            CanvasTheme::Light => "#ffffff",
        };
        export_board_svg(&board.name, bg, &objects)
    };
    std::fs::write(&out_path, svg.as_bytes()).map_err(|e| e.to_string())?;
    let result = ExportResult {
        file_path: out_path,
        format: "svg".to_string(),
        byte_size: svg.len() as u64,
    };
    let _ = app.emit("aidw://export-complete", &result);
    Ok(result)
}

#[tauri::command]
pub fn export_project_archive(
    app: AppHandle,
    state: State<'_, AppState>,
    project_id: String,
    out_path: String,
) -> Result<ExportResult, String> {
    let byte_size = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        storage
            .export_project_aidw(&project_id, Path::new(&out_path))
            .map_err(String::from)?
    };
    let result = ExportResult {
        file_path: out_path,
        format: "aidw".to_string(),
        byte_size,
    };
    let _ = app.emit("aidw://export-complete", &result);
    Ok(result)
}

#[tauri::command]
pub fn import_project_archive(
    state: State<'_, AppState>,
    workspace_id: String,
    archive_path: String,
) -> Result<CreateProjectResult, String> {
    let project_id = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        let proj = storage
            .import_project_aidw(&workspace_id, Path::new(&archive_path))
            .map_err(String::from)?;
        proj.id
    };
    open_project(state, project_id)
}
