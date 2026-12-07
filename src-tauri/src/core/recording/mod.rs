use serde::{Deserialize, Serialize};

/// Recording metadata & session tracking (FFmpeg encoding deferred to post-v1 per spec).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecordingRecord {
    pub id: String,
    pub project_id: String,
    pub board_id: Option<String>,
    pub title: String,
    pub duration_seconds: f64,
    pub file_path: String,
    pub created_at: String,
}
