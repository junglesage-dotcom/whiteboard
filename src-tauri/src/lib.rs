pub mod commands;
pub mod core;
pub mod state;

#[cfg(test)]
mod tests;

use tauri::Manager;

use crate::commands::{ai, canvas, documents, export, media, projects};
use crate::state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::env::temp_dir().join("aidw"));
            let state = AppState::initialize(&app_data_dir)
                .map_err(|e| Box::new(std::io::Error::new(std::io::ErrorKind::Other, e.to_string())))?;
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            projects::bootstrap_app,
            projects::list_workspaces,
            projects::create_workspace,
            projects::rename_workspace,
            projects::delete_workspace,
            projects::list_projects,
            projects::create_project,
            projects::open_project,
            projects::rename_project,
            projects::duplicate_project,
            projects::set_project_archived,
            projects::delete_project,
            projects::create_board,
            projects::duplicate_board,
            projects::delete_board,
            projects::apply_template_to_new_board,
            projects::save_board_as_template,
            projects::save_recovery_snapshot,
            projects::restore_recovery_snapshot,
            projects::get_app_settings,
            projects::update_app_settings,
            canvas::get_board_snapshot,
            canvas::create_canvas_object,
            canvas::update_canvas_objects,
            canvas::delete_canvas_objects,
            canvas::erase_at_point,
            canvas::undo_board_action,
            canvas::redo_board_action,
            canvas::group_canvas_objects,
            canvas::ungroup_canvas_objects,
            canvas::update_board_settings,
            documents::import_asset_file,
            documents::load_project_asset,
            media::evaluate_math_expression,
            media::sample_math_function,
            ai::request_ai_proposal,
            ai::approve_ai_proposal,
            export::export_board_image_or_pdf,
            export::export_board_svg_file,
            export::export_project_archive,
            export::import_project_archive,
        ])
        .run(tauri::generate_context!())
        .expect("error while running AIDW desktop application");
}
