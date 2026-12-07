use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;
use std::path::Path;
use tauri::State;

use crate::core::documents::{validate_non_empty_file, AssetRecord};
use crate::core::multimedia::infer_mime_type;
use crate::state::AppState;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportAssetResult {
    pub asset: AssetRecord,
    pub data_url: Option<String>,
    pub base64_data: Option<String>,
}

#[tauri::command]
pub fn import_asset_file(
    state: State<'_, AppState>,
    project_id: String,
    file_path: String,
) -> Result<ImportAssetResult, String> {
    let path = Path::new(&file_path);
    validate_non_empty_file(path).map_err(String::from)?;

    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("imported_asset")
        .to_string();
    let mime_type = infer_mime_type(&file_name).to_string();
    let bytes = std::fs::read(path).map_err(|e| e.to_string())?;

    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let asset = storage
        .save_asset(&project_id, &file_name, &mime_type, &bytes)
        .map_err(String::from)?;

    let b64 = STANDARD.encode(&bytes);
    let data_url = if mime_type.starts_with("image/") {
        Some(format!("data:{mime_type};base64,{b64}"))
    } else {
        None
    };

    Ok(ImportAssetResult {
        asset,
        data_url,
        base64_data: if mime_type == "application/pdf" || mime_type.starts_with("audio/") || mime_type.starts_with("video/") {
            Some(b64)
        } else {
            None
        },
    })
}

#[tauri::command]
pub fn load_project_asset(
    state: State<'_, AppState>,
    asset_id: String,
) -> Result<ImportAssetResult, String> {
    let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
    let (asset, bytes) = storage.get_asset_bytes(&asset_id).map_err(String::from)?;
    let b64 = STANDARD.encode(&bytes);
    let data_url = if asset.mime_type.starts_with("image/") {
        Some(format!("data:{};base64,{b64}", asset.mime_type))
    } else {
        None
    };

    Ok(ImportAssetResult {
        asset,
        data_url,
        base64_data: Some(b64),
    })
}
