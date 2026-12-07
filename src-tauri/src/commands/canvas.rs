use serde::Deserialize;
use tauri::{AppHandle, Emitter, State};

use crate::core::canvas::{BoardBackground, BoardRecord, BoardSnapshot, CanvasTheme};
use crate::core::drawing::{erase_stroke_region, simplify_stroke_points, smooth_stroke_points};
use crate::core::error::{AidwError, AidwResult};
use crate::core::geometry::normalize_flat_points;
use crate::core::history::{apply_patches_to_vec, HistoryOperation};
use crate::core::objects::{
    CanvasObject, ObjectPayload, ObjectStyle, ObjectType, UpdateObjectPatch,
};
use crate::core::storage::StorageEngine;
use crate::state::AppState;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewObjectInput {
    pub id: Option<String>,
    pub board_id: String,
    pub page_id: Option<String>,
    #[serde(rename = "type")]
    pub object_type: ObjectType,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub rotation: f64,
    pub z_index: i32,
    pub visible: bool,
    pub locked: bool,
    pub group_id: Option<String>,
    pub style: ObjectStyle,
    pub payload: ObjectPayload,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateObjectRequest {
    pub board_id: String,
    pub object: NewObjectInput,
    pub label: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjectUpdateEntry {
    pub id: String,
    pub patch: UpdateObjectPatch,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateObjectsRequest {
    pub board_id: String,
    pub updates: Vec<ObjectUpdateEntry>,
    pub label: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateBoardRequest {
    pub board_id: String,
    pub name: Option<String>,
    pub background: Option<BoardBackground>,
    pub theme: Option<CanvasTheme>,
    pub locked: Option<bool>,
    pub viewport_x: Option<f64>,
    pub viewport_y: Option<f64>,
    pub viewport_zoom: Option<f64>,
}

pub fn build_board_snapshot(state: &AppState, board_id: &str) -> AidwResult<BoardSnapshot> {
    let storage = state
        .storage
        .lock()
        .map_err(|_| AidwError::Validation("Storage lock poisoned".to_string()))?;
    let history = state
        .history
        .lock()
        .map_err(|_| AidwError::Validation("History lock poisoned".to_string()))?;

    let board = storage.get_board(board_id)?;
    let objects = storage.list_board_objects(board_id)?;
    let bh = history.get(board_id);

    Ok(BoardSnapshot {
        board,
        objects,
        can_undo: bh.map(|h| h.can_undo()).unwrap_or(false),
        can_redo: bh.map(|h| h.can_redo()).unwrap_or(false),
        undo_label: bh.and_then(|h| h.undo_label()),
        redo_label: bh.and_then(|h| h.redo_label()),
    })
}

pub fn create_object_impl(
    state: &AppState,
    req: CreateObjectRequest,
) -> AidwResult<BoardSnapshot> {
    {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AidwError::Validation("Storage lock poisoned".to_string()))?;
        let board = storage.get_board(&req.board_id)?;
        if board.locked {
            return Err(AidwError::BoardLocked(board.name));
        }

        let now = StorageEngine::now_iso();
        let mut obj = CanvasObject {
            id: req
                .object
                .id
                .unwrap_or_else(|| uuid::Uuid::new_v4().to_string()),
            board_id: req.board_id.clone(),
            page_id: req.object.page_id,
            object_type: req.object.object_type,
            x: req.object.x,
            y: req.object.y,
            width: req.object.width.max(1.0),
            height: req.object.height.max(1.0),
            rotation: req.object.rotation,
            z_index: req.object.z_index,
            visible: req.object.visible,
            locked: req.object.locked,
            group_id: req.object.group_id,
            style: req.object.style,
            payload: req.object.payload,
            created_at: now.clone(),
            updated_at: now,
        };

        // Process completed strokes in Rust (simplify + smooth + normalize bounding box)
        if let ObjectPayload::Stroke {
            tool,
            points,
            pressures,
            smoothing,
        } = &obj.payload
        {
            let abs_points: Vec<f64> = points
                .chunks_exact(2)
                .flat_map(|c| [obj.x + c[0], obj.y + c[1]])
                .collect();
            let simplified = simplify_stroke_points(&abs_points, 0.75);
            let smoothed = if *smoothing > 0.0 && simplified.len() >= 6 {
                smooth_stroke_points(&simplified, 1)
            } else {
                simplified
            };
            let (nx, ny, nw, nh, rel) = normalize_flat_points(&smoothed);
            obj.x = nx;
            obj.y = ny;
            obj.width = nw;
            obj.height = nh;
            obj.payload = ObjectPayload::Stroke {
                tool: tool.clone(),
                points: rel,
                pressures: pressures.clone(),
                smoothing: *smoothing,
            };
        }

        storage.insert_object(&obj)?;
        let mut history = state
            .history
            .lock()
            .map_err(|_| AidwError::Validation("History lock poisoned".to_string()))?;
        let label = req.label.unwrap_or_else(|| "Create object".to_string());
        history
            .get_or_create(&req.board_id)
            .push(HistoryOperation::CreateObjects {
                label,
                objects: vec![obj],
            });
    }
    build_board_snapshot(state, &req.board_id)
}

pub fn update_objects_impl(
    state: &AppState,
    req: UpdateObjectsRequest,
) -> AidwResult<BoardSnapshot> {
    {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AidwError::Validation("Storage lock poisoned".to_string()))?;
        let board = storage.get_board(&req.board_id)?;
        if board.locked {
            return Err(AidwError::BoardLocked(board.name));
        }
        let mut objects = storage.list_board_objects(&req.board_id)?;
        let now = StorageEngine::now_iso();
        let pairs: Vec<(String, UpdateObjectPatch)> = req
            .updates
            .into_iter()
            .map(|u| (u.id, u.patch))
            .collect();
        let (before, after) = apply_patches_to_vec(&mut objects, &pairs, &now);
        if !after.is_empty() {
            for obj in &after {
                storage.insert_object(obj)?;
            }
            let mut history = state
                .history
                .lock()
                .map_err(|_| AidwError::Validation("History lock poisoned".to_string()))?;
            let label = req.label.unwrap_or_else(|| "Update object".to_string());
            history
                .get_or_create(&req.board_id)
                .push(HistoryOperation::UpdateObjects {
                    label,
                    before,
                    after,
                });
        }
    }
    build_board_snapshot(state, &req.board_id)
}

pub fn delete_objects_impl(
    state: &AppState,
    board_id: &str,
    object_ids: Vec<String>,
) -> AidwResult<BoardSnapshot> {
    {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AidwError::Validation("Storage lock poisoned".to_string()))?;
        let board = storage.get_board(board_id)?;
        if board.locked {
            return Err(AidwError::BoardLocked(board.name));
        }
        let existing = storage.list_board_objects(board_id)?;
        let deleted: Vec<CanvasObject> = existing
            .into_iter()
            .filter(|o| object_ids.contains(&o.id) && !o.locked)
            .collect();
        if !deleted.is_empty() {
            let del_ids: Vec<String> = deleted.iter().map(|o| o.id.clone()).collect();
            storage.delete_objects(board_id, &del_ids)?;
            let mut history = state
                .history
                .lock()
                .map_err(|_| AidwError::Validation("History lock poisoned".to_string()))?;
            history
                .get_or_create(board_id)
                .push(HistoryOperation::DeleteObjects {
                    label: format!("Delete {} object(s)", deleted.len()),
                    objects: deleted,
                });
        }
    }
    build_board_snapshot(state, board_id)
}

pub fn erase_at_point_impl(
    state: &AppState,
    board_id: &str,
    x: f64,
    y: f64,
    radius: f64,
    partial_strokes: bool,
) -> AidwResult<BoardSnapshot> {
    {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AidwError::Validation("Storage lock poisoned".to_string()))?;
        let board = storage.get_board(board_id)?;
        if board.locked {
            return Err(AidwError::BoardLocked(board.name));
        }
        let before = storage.list_board_objects(board_id)?;
        let mut after = Vec::with_capacity(before.len());
        let mut changed = false;
        let now = StorageEngine::now_iso();

        for obj in &before {
            if obj.locked {
                after.push(obj.clone());
                continue;
            }
            match &obj.payload {
                ObjectPayload::Stroke {
                    tool,
                    points,
                    pressures,
                    smoothing,
                } if partial_strokes => {
                    let segments = erase_stroke_region(obj.x, obj.y, points, x, y, radius);
                    if segments.len() == 1
                        && segments[0].len() == points.len()
                    {
                        after.push(obj.clone());
                    } else {
                        changed = true;
                        for (idx, seg) in segments.into_iter().enumerate() {
                            let (nx, ny, nw, nh, rel) = normalize_flat_points(&seg);
                            let mut clone = obj.clone();
                            if idx > 0 {
                                clone.id = uuid::Uuid::new_v4().to_string();
                            }
                            clone.x = nx;
                            clone.y = ny;
                            clone.width = nw;
                            clone.height = nh;
                            clone.updated_at = now.clone();
                            clone.payload = ObjectPayload::Stroke {
                                tool: tool.clone(),
                                points: rel,
                                pressures: pressures.clone(),
                                smoothing: *smoothing,
                            };
                            after.push(clone);
                        }
                    }
                }
                _ => {
                    let hit = x >= obj.x - radius
                        && x <= obj.x + obj.width + radius
                        && y >= obj.y - radius
                        && y <= obj.y + obj.height + radius;
                    if hit {
                        changed = true;
                    } else {
                        after.push(obj.clone());
                    }
                }
            }
        }

        if changed {
            storage.replace_board_objects(board_id, &after)?;
            let mut history = state
                .history
                .lock()
                .map_err(|_| AidwError::Validation("History lock poisoned".to_string()))?;
            history
                .get_or_create(board_id)
                .push(HistoryOperation::ReplaceBoardObjects {
                    label: "Erase".to_string(),
                    before,
                    after,
                });
        }
    }
    build_board_snapshot(state, board_id)
}

pub fn undo_impl(state: &AppState, board_id: &str) -> AidwResult<BoardSnapshot> {
    {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AidwError::Validation("Storage lock poisoned".to_string()))?;
        let mut history = state
            .history
            .lock()
            .map_err(|_| AidwError::Validation("History lock poisoned".to_string()))?;

        if let Some(op) = history.get_or_create(board_id).pop_undo() {
            match op {
                HistoryOperation::CreateObjects { objects, .. } => {
                    let ids: Vec<String> = objects.iter().map(|o| o.id.clone()).collect();
                    storage.delete_objects(board_id, &ids)?;
                }
                HistoryOperation::DeleteObjects { objects, .. } => {
                    for obj in &objects {
                        storage.insert_object(obj)?;
                    }
                }
                HistoryOperation::UpdateObjects { before, .. } => {
                    for obj in &before {
                        storage.insert_object(obj)?;
                    }
                }
                HistoryOperation::ReplaceBoardObjects { before, .. } => {
                    storage.replace_board_objects(board_id, &before)?;
                }
            }
        }
    }
    build_board_snapshot(state, board_id)
}

pub fn redo_impl(state: &AppState, board_id: &str) -> AidwResult<BoardSnapshot> {
    {
        let storage = state
            .storage
            .lock()
            .map_err(|_| AidwError::Validation("Storage lock poisoned".to_string()))?;
        let mut history = state
            .history
            .lock()
            .map_err(|_| AidwError::Validation("History lock poisoned".to_string()))?;

        if let Some(op) = history.get_or_create(board_id).pop_redo() {
            match op {
                HistoryOperation::CreateObjects { objects, .. } => {
                    for obj in &objects {
                        storage.insert_object(obj)?;
                    }
                }
                HistoryOperation::DeleteObjects { objects, .. } => {
                    let ids: Vec<String> = objects.iter().map(|o| o.id.clone()).collect();
                    storage.delete_objects(board_id, &ids)?;
                }
                HistoryOperation::UpdateObjects { after, .. } => {
                    for obj in &after {
                        storage.insert_object(obj)?;
                    }
                }
                HistoryOperation::ReplaceBoardObjects { after, .. } => {
                    storage.replace_board_objects(board_id, &after)?;
                }
            }
        }
    }
    build_board_snapshot(state, board_id)
}

#[tauri::command]
pub fn get_board_snapshot(state: State<'_, AppState>, board_id: String) -> Result<BoardSnapshot, String> {
    build_board_snapshot(&state, &board_id).map_err(Into::into)
}

#[tauri::command]
pub fn create_canvas_object(
    app: AppHandle,
    state: State<'_, AppState>,
    req: CreateObjectRequest,
) -> Result<BoardSnapshot, String> {
    let snap = create_object_impl(&state, req).map_err(String::from)?;
    let _ = app.emit("aidw://board-changed", &snap.board.id);
    Ok(snap)
}

#[tauri::command]
pub fn update_canvas_objects(
    app: AppHandle,
    state: State<'_, AppState>,
    req: UpdateObjectsRequest,
) -> Result<BoardSnapshot, String> {
    let snap = update_objects_impl(&state, req).map_err(String::from)?;
    let _ = app.emit("aidw://board-changed", &snap.board.id);
    Ok(snap)
}

#[tauri::command]
pub fn delete_canvas_objects(
    app: AppHandle,
    state: State<'_, AppState>,
    board_id: String,
    object_ids: Vec<String>,
) -> Result<BoardSnapshot, String> {
    let snap = delete_objects_impl(&state, &board_id, object_ids).map_err(String::from)?;
    let _ = app.emit("aidw://board-changed", &snap.board.id);
    Ok(snap)
}

#[tauri::command]
pub fn erase_at_point(
    state: State<'_, AppState>,
    board_id: String,
    x: f64,
    y: f64,
    radius: f64,
    partial_strokes: bool,
) -> Result<BoardSnapshot, String> {
    erase_at_point_impl(&state, &board_id, x, y, radius, partial_strokes).map_err(Into::into)
}

#[tauri::command]
pub fn undo_board_action(state: State<'_, AppState>, board_id: String) -> Result<BoardSnapshot, String> {
    undo_impl(&state, &board_id).map_err(Into::into)
}

#[tauri::command]
pub fn redo_board_action(state: State<'_, AppState>, board_id: String) -> Result<BoardSnapshot, String> {
    redo_impl(&state, &board_id).map_err(Into::into)
}

#[tauri::command]
pub fn group_canvas_objects(
    state: State<'_, AppState>,
    board_id: String,
    object_ids: Vec<String>,
    group_id: Option<String>,
) -> Result<BoardSnapshot, String> {
    let gid = group_id.unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    let updates = object_ids
        .into_iter()
        .map(|id| ObjectUpdateEntry {
            id,
            patch: UpdateObjectPatch {
                group_id: Some(Some(gid.clone())),
                ..Default::default()
            },
        })
        .collect();
    update_objects_impl(
        &state,
        UpdateObjectsRequest {
            board_id,
            updates,
            label: Some("Group objects".to_string()),
        },
    )
    .map_err(Into::into)
}

#[tauri::command]
pub fn ungroup_canvas_objects(
    state: State<'_, AppState>,
    board_id: String,
    object_ids: Vec<String>,
) -> Result<BoardSnapshot, String> {
    let updates = object_ids
        .into_iter()
        .map(|id| ObjectUpdateEntry {
            id,
            patch: UpdateObjectPatch {
                group_id: Some(None),
                ..Default::default()
            },
        })
        .collect();
    update_objects_impl(
        &state,
        UpdateObjectsRequest {
            board_id,
            updates,
            label: Some("Ungroup objects".to_string()),
        },
    )
    .map_err(Into::into)
}

#[tauri::command]
pub fn update_board_settings(
    state: State<'_, AppState>,
    req: UpdateBoardRequest,
) -> Result<BoardRecord, String> {
    let storage = state
        .storage
        .lock()
        .map_err(|_| "Storage lock poisoned".to_string())?;
    let viewport = match (req.viewport_x, req.viewport_y, req.viewport_zoom) {
        (Some(x), Some(y), Some(z)) => Some((x, y, z)),
        _ => None,
    };
    storage
        .update_board_settings(
            &req.board_id,
            req.name.as_deref(),
            req.background,
            req.theme,
            req.locked,
            viewport,
        )
        .map_err(Into::into)
}
