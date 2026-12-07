use tauri::State;

use crate::commands::canvas::{build_board_snapshot, create_object_impl, CreateObjectRequest, NewObjectInput};
use crate::core::ai::{
    AiProposalRequest, AiProposalResponse, AiProvider, OfflineStructuredAssistant, ProposedObject,
};
use crate::core::canvas::BoardSnapshot;
use crate::state::AppState;

#[tauri::command]
pub fn request_ai_proposal(
    state: State<'_, AppState>,
    req: AiProposalRequest,
) -> Result<AiProposalResponse, String> {
    let settings = {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        storage.load_settings().map_err(String::from)?
    };
    if !settings.ai_enabled {
        return Err("AI assistance is disabled in Settings".to_string());
    }

    let assistant = OfflineStructuredAssistant;
    let proposal = assistant.generate_proposal(&req);

    {
        let storage = state.storage.lock().map_err(|_| "Storage lock poisoned".to_string())?;
        let _ = storage.log_ai_session(
            &req.board_id,
            &proposal.provider_used,
            &req.mode,
            &req.prompt,
            &proposal.summary,
            false,
        );
    }

    Ok(proposal)
}

#[tauri::command]
pub fn approve_ai_proposal(
    state: State<'_, AppState>,
    board_id: String,
    objects: Vec<ProposedObject>,
) -> Result<BoardSnapshot, String> {
    for obj in objects {
        create_object_impl(
            &state,
            CreateObjectRequest {
                board_id: board_id.clone(),
                object: NewObjectInput {
                    id: None,
                    board_id: board_id.clone(),
                    page_id: obj.page_id,
                    object_type: obj.object_type,
                    x: obj.x,
                    y: obj.y,
                    width: obj.width,
                    height: obj.height,
                    rotation: obj.rotation,
                    z_index: obj.z_index,
                    visible: obj.visible,
                    locked: obj.locked,
                    group_id: obj.group_id,
                    style: obj.style,
                    payload: obj.payload,
                },
                label: Some("Apply AI proposal".to_string()),
            },
        )
        .map_err(String::from)?;
    }
    build_board_snapshot(&state, &board_id).map_err(Into::into)
}
