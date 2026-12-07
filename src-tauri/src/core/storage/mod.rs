use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

use crate::core::canvas::{BoardBackground, BoardRecord, CanvasTheme};
use crate::core::documents::{is_safe_archive_path, AssetRecord};
use crate::core::error::{AidwError, AidwResult};
use crate::core::objects::{CanvasObject, ObjectPayload, ObjectStyle, ObjectType};
use crate::core::projects::{
    builtin_templates, FolderRecord, ProjectRecord, TemplateRecord, WorkspaceRecord,
};

const MIGRATION_001: &str = include_str!("../../../migrations/001_init.sql");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub app_theme: String,
    pub accent_color: String,
    pub autosave_interval_seconds: u32,
    pub ai_enabled: bool,
    pub ai_provider: String,
    pub ai_endpoint: Option<String>,
    pub ai_model: Option<String>,
    pub storage_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryInfo {
    pub has_recovery: bool,
    pub last_saved_at: Option<String>,
    pub project_id: Option<String>,
    pub project_name: Option<String>,
    pub snapshot_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AidwProjectArchiveManifest {
    pub format_version: String,
    pub exported_at: String,
    pub project: ProjectRecord,
    pub boards: Vec<BoardRecord>,
    pub objects: Vec<CanvasObject>,
    pub assets: Vec<AssetRecord>,
}

pub struct StorageEngine {
    pub conn: Connection,
    pub root_dir: PathBuf,
    pub assets_dir: PathBuf,
    pub backups_dir: PathBuf,
}

impl StorageEngine {
    pub fn open(root_dir: &Path) -> AidwResult<Self> {
        std::fs::create_dir_all(root_dir)?;
        let assets_dir = root_dir.join("assets");
        let backups_dir = root_dir.join("backups");
        std::fs::create_dir_all(&assets_dir)?;
        std::fs::create_dir_all(&backups_dir)?;

        let db_path = root_dir.join("aidw.sqlite");
        let conn = Connection::open(&db_path)?;
        conn.execute_batch(MIGRATION_001)?;

        let engine = Self {
            conn,
            root_dir: root_dir.to_path_buf(),
            assets_dir,
            backups_dir,
        };
        engine.ensure_default_seed()?;
        Ok(engine)
    }

    pub fn now_iso() -> String {
        Utc::now().to_rfc3339()
    }

    fn ensure_default_seed(&self) -> AidwResult<()> {
        let count: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM workspaces", [], |r| r.get(0))?;
        let now = Self::now_iso();

        if count == 0 {
            let ws_id = uuid::Uuid::new_v4().to_string();
            let proj_id = uuid::Uuid::new_v4().to_string();
            let board_id = uuid::Uuid::new_v4().to_string();

            self.conn.execute(
                "INSERT INTO workspaces (id, name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![ws_id, "Default Workspace", "Primary local offline workspace", now, now],
            )?;
            self.conn.execute(
                "INSERT INTO projects (id, workspace_id, folder_id, name, description, archived, created_at, updated_at) VALUES (?1, ?2, NULL, ?3, ?4, 0, ?5, ?6)",
                params![proj_id, ws_id, "Getting Started Board", "Sample AIDW project for drawing, diagrams, math, and documents", now, now],
            )?;
            self.conn.execute(
                "INSERT INTO boards (id, project_id, name, sort_order, background, theme, locked, viewport_x, viewport_y, viewport_zoom, created_at, updated_at) VALUES (?1, ?2, ?3, 0, 'grid', 'light', 0, 0.0, 0.0, 1.0, ?4, ?5)",
                params![board_id, proj_id, "Board 1", now, now],
            )?;
        }

        // Seed built-in templates if missing
        for tpl in builtin_templates(&now) {
            let exists: i64 = self.conn.query_row(
                "SELECT COUNT(*) FROM templates WHERE id = ?1",
                params![tpl.id],
                |r| r.get(0),
            )?;
            if exists == 0 {
                let bg_str = serde_json::to_string(&tpl.background)?
                    .trim_matches('"')
                    .to_string();
                let objs_json = serde_json::to_string(&tpl.objects)?;
                self.conn.execute(
                    "INSERT INTO templates (id, name, category, description, background, objects_json, is_builtin, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7)",
                    params![tpl.id, tpl.name, tpl.category, tpl.description, bg_str, objs_json, now],
                )?;
            }
        }

        // Seed default settings if absent
        let settings_exists: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM settings WHERE key = 'app_settings'",
            [],
            |r| r.get(0),
        )?;
        if settings_exists == 0 {
            let defaults = AppSettings {
                app_theme: "system".to_string(),
                accent_color: "#2563eb".to_string(),
                autosave_interval_seconds: 15,
                ai_enabled: true,
                ai_provider: "offline_assistant".to_string(),
                ai_endpoint: None,
                ai_model: None,
                storage_dir: self.root_dir.display().to_string(),
            };
            self.save_settings(&defaults)?;
        }

        Ok(())
    }

    pub fn list_workspaces(&self) -> AidwResult<Vec<WorkspaceRecord>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, name, description, created_at, updated_at FROM workspaces ORDER BY created_at ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(WorkspaceRecord {
                id: r.get(0)?,
                name: r.get(1)?,
                description: r.get(2)?,
                created_at: r.get(3)?,
                updated_at: r.get(4)?,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    pub fn create_workspace(&self, name: &str, description: &str) -> AidwResult<WorkspaceRecord> {
        let clean = name.trim();
        if clean.is_empty() {
            return Err(AidwError::Validation("Workspace name cannot be empty".to_string()));
        }
        let now = Self::now_iso();
        let ws = WorkspaceRecord {
            id: uuid::Uuid::new_v4().to_string(),
            name: clean.to_string(),
            description: description.to_string(),
            created_at: now.clone(),
            updated_at: now,
        };
        self.conn.execute(
            "INSERT INTO workspaces (id, name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![ws.id, ws.name, ws.description, ws.created_at, ws.updated_at],
        )?;
        Ok(ws)
    }

    pub fn rename_workspace(&self, id: &str, name: &str) -> AidwResult<WorkspaceRecord> {
        let clean = name.trim();
        if clean.is_empty() {
            return Err(AidwError::Validation("Workspace name cannot be empty".to_string()));
        }
        let now = Self::now_iso();
        let affected = self.conn.execute(
            "UPDATE workspaces SET name = ?1, updated_at = ?2 WHERE id = ?3",
            params![clean, now, id],
        )?;
        if affected == 0 {
            return Err(AidwError::NotFound(format!("Workspace {id}")));
        }
        self.list_workspaces()?
            .into_iter()
            .find(|w| w.id == id)
            .ok_or_else(|| AidwError::NotFound(format!("Workspace {id}")))
    }

    pub fn delete_workspace(&self, id: &str) -> AidwResult<()> {
        let total: i64 = self
            .conn
            .query_row("SELECT COUNT(*) FROM workspaces", [], |r| r.get(0))?;
        if total <= 1 {
            return Err(AidwError::Validation(
                "Cannot delete the last remaining workspace".to_string(),
            ));
        }
        let affected = self
            .conn
            .execute("DELETE FROM workspaces WHERE id = ?1", params![id])?;
        if affected == 0 {
            return Err(AidwError::NotFound(format!("Workspace {id}")));
        }
        Ok(())
    }

    pub fn list_folders(&self, workspace_id: &str) -> AidwResult<Vec<FolderRecord>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, workspace_id, parent_id, name, created_at FROM folders WHERE workspace_id = ?1 ORDER BY name ASC",
        )?;
        let rows = stmt.query_map(params![workspace_id], |r| {
            Ok(FolderRecord {
                id: r.get(0)?,
                workspace_id: r.get(1)?,
                parent_id: r.get(2)?,
                name: r.get(3)?,
                created_at: r.get(4)?,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    pub fn list_projects(&self, workspace_id: &str, include_archived: bool) -> AidwResult<Vec<ProjectRecord>> {
        let sql = if include_archived {
            "SELECT id, workspace_id, folder_id, name, description, archived, created_at, updated_at FROM projects WHERE workspace_id = ?1 ORDER BY updated_at DESC"
        } else {
            "SELECT id, workspace_id, folder_id, name, description, archived, created_at, updated_at FROM projects WHERE workspace_id = ?1 AND archived = 0 ORDER BY updated_at DESC"
        };
        let mut stmt = self.conn.prepare(sql)?;
        let rows = stmt.query_map(params![workspace_id], |r| {
            let id: String = r.get(0)?;
            Ok(ProjectRecord {
                id,
                workspace_id: r.get(1)?,
                folder_id: r.get(2)?,
                name: r.get(3)?,
                description: r.get(4)?,
                tags: Vec::new(),
                archived: r.get::<_, i64>(5)? != 0,
                created_at: r.get(6)?,
                updated_at: r.get(7)?,
            })
        })?;
        let mut out = Vec::new();
        for mut p in rows.flatten() {
            p.tags = self.get_project_tags(&p.id)?;
            out.push(p);
        }
        Ok(out)
    }

    fn get_project_tags(&self, project_id: &str) -> AidwResult<Vec<String>> {
        let mut stmt = self.conn.prepare(
            "SELECT t.name FROM tags t INNER JOIN project_tags pt ON pt.tag_id = t.id WHERE pt.project_id = ?1 ORDER BY t.name ASC",
        )?;
        let rows = stmt.query_map(params![project_id], |r| r.get::<_, String>(0))?;
        let mut tags = Vec::new();
        for t in rows {
            tags.push(t?);
        }
        Ok(tags)
    }

    pub fn create_project(
        &self,
        workspace_id: &str,
        name: &str,
        description: &str,
        tags: &[String],
    ) -> AidwResult<(ProjectRecord, BoardRecord)> {
        let clean = name.trim();
        if clean.is_empty() {
            return Err(AidwError::Validation("Project name cannot be empty".to_string()));
        }
        let now = Self::now_iso();
        let proj = ProjectRecord {
            id: uuid::Uuid::new_v4().to_string(),
            workspace_id: workspace_id.to_string(),
            folder_id: None,
            name: clean.to_string(),
            description: description.to_string(),
            tags: tags.to_vec(),
            archived: false,
            created_at: now.clone(),
            updated_at: now.clone(),
        };
        self.conn.execute(
            "INSERT INTO projects (id, workspace_id, folder_id, name, description, archived, created_at, updated_at) VALUES (?1, ?2, NULL, ?3, ?4, 0, ?5, ?6)",
            params![proj.id, proj.workspace_id, proj.name, proj.description, proj.created_at, proj.updated_at],
        )?;
        self.set_project_tags(&proj.id, tags)?;

        let board = self.create_board(&proj.id, "Board 1", BoardBackground::Grid, CanvasTheme::Light)?;
        Ok((proj, board))
    }

    pub fn set_project_tags(&self, project_id: &str, tags: &[String]) -> AidwResult<()> {
        self.conn.execute(
            "DELETE FROM project_tags WHERE project_id = ?1",
            params![project_id],
        )?;
        for tag in tags {
            let clean = tag.trim();
            if clean.is_empty() {
                continue;
            }
            let existing_id: Option<String> = self
                .conn
                .query_row(
                    "SELECT id FROM tags WHERE name = ?1",
                    params![clean],
                    |r| r.get(0),
                )
                .optional()?;
            let tag_id = match existing_id {
                Some(id) => id,
                None => {
                    let id = uuid::Uuid::new_v4().to_string();
                    self.conn.execute(
                        "INSERT INTO tags (id, name) VALUES (?1, ?2)",
                        params![id, clean],
                    )?;
                    id
                }
            };
            self.conn.execute(
                "INSERT OR IGNORE INTO project_tags (project_id, tag_id) VALUES (?1, ?2)",
                params![project_id, tag_id],
            )?;
        }
        Ok(())
    }

    pub fn rename_project(&self, project_id: &str, name: &str) -> AidwResult<ProjectRecord> {
        let clean = name.trim();
        if clean.is_empty() {
            return Err(AidwError::Validation("Project name cannot be empty".to_string()));
        }
        let now = Self::now_iso();
        let affected = self.conn.execute(
            "UPDATE projects SET name = ?1, updated_at = ?2 WHERE id = ?3",
            params![clean, now, project_id],
        )?;
        if affected == 0 {
            return Err(AidwError::NotFound(format!("Project {project_id}")));
        }
        self.get_project(project_id)
    }

    pub fn set_project_archived(&self, project_id: &str, archived: bool) -> AidwResult<ProjectRecord> {
        let now = Self::now_iso();
        let affected = self.conn.execute(
            "UPDATE projects SET archived = ?1, updated_at = ?2 WHERE id = ?3",
            params![if archived { 1 } else { 0 }, now, project_id],
        )?;
        if affected == 0 {
            return Err(AidwError::NotFound(format!("Project {project_id}")));
        }
        self.get_project(project_id)
    }

    pub fn delete_project(&self, project_id: &str) -> AidwResult<()> {
        let affected = self
            .conn
            .execute("DELETE FROM projects WHERE id = ?1", params![project_id])?;
        if affected == 0 {
            return Err(AidwError::NotFound(format!("Project {project_id}")));
        }
        Ok(())
    }

    pub fn duplicate_project(&self, project_id: &str) -> AidwResult<ProjectRecord> {
        let orig = self.get_project(project_id)?;
        let (dup, default_board) = self.create_project(
            &orig.workspace_id,
            &format!("{} (Copy)", orig.name),
            &orig.description,
            &orig.tags,
        )?;
        // Remove the auto-created empty board and clone original boards + objects
        self.conn
            .execute("DELETE FROM boards WHERE id = ?1", params![default_board.id])?;

        let orig_boards = self.list_boards(project_id)?;
        for b in orig_boards {
            let new_board = self.create_board(&dup.id, &b.name, b.background.clone(), b.theme.clone())?;
            let objs = self.list_board_objects(&b.id)?;
            let now = Self::now_iso();
            for mut o in objs {
                o.id = uuid::Uuid::new_v4().to_string();
                o.board_id = new_board.id.clone();
                o.created_at = now.clone();
                o.updated_at = now.clone();
                self.insert_object(&o)?;
            }
        }
        self.get_project(&dup.id)
    }

    pub fn get_project(&self, project_id: &str) -> AidwResult<ProjectRecord> {
        let mut proj = self
            .conn
            .query_row(
                "SELECT id, workspace_id, folder_id, name, description, archived, created_at, updated_at FROM projects WHERE id = ?1",
                params![project_id],
                |r| {
                    Ok(ProjectRecord {
                        id: r.get(0)?,
                        workspace_id: r.get(1)?,
                        folder_id: r.get(2)?,
                        name: r.get(3)?,
                        description: r.get(4)?,
                        tags: Vec::new(),
                        archived: r.get::<_, i64>(5)? != 0,
                        created_at: r.get(6)?,
                        updated_at: r.get(7)?,
                    })
                },
            )
            .optional()?
            .ok_or_else(|| AidwError::NotFound(format!("Project {project_id}")))?;
        proj.tags = self.get_project_tags(&proj.id)?;
        Ok(proj)
    }

    pub fn list_boards(&self, project_id: &str) -> AidwResult<Vec<BoardRecord>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, project_id, name, sort_order, background, theme, locked, viewport_x, viewport_y, viewport_zoom, created_at, updated_at FROM boards WHERE project_id = ?1 ORDER BY sort_order ASC, created_at ASC",
        )?;
        let rows = stmt.query_map(params![project_id], |r| {
            let bg_str: String = r.get(4)?;
            let theme_str: String = r.get(5)?;
            Ok(BoardRecord {
                id: r.get(0)?,
                project_id: r.get(1)?,
                name: r.get(2)?,
                sort_order: r.get(3)?,
                background: parse_background(&bg_str),
                theme: parse_canvas_theme(&theme_str),
                locked: r.get::<_, i64>(6)? != 0,
                viewport_x: r.get(7)?,
                viewport_y: r.get(8)?,
                viewport_zoom: r.get(9)?,
                created_at: r.get(10)?,
                updated_at: r.get(11)?,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    pub fn get_board(&self, board_id: &str) -> AidwResult<BoardRecord> {
        self.conn
            .query_row(
                "SELECT id, project_id, name, sort_order, background, theme, locked, viewport_x, viewport_y, viewport_zoom, created_at, updated_at FROM boards WHERE id = ?1",
                params![board_id],
                |r| {
                    let bg_str: String = r.get(4)?;
                    let theme_str: String = r.get(5)?;
                    Ok(BoardRecord {
                        id: r.get(0)?,
                        project_id: r.get(1)?,
                        name: r.get(2)?,
                        sort_order: r.get(3)?,
                        background: parse_background(&bg_str),
                        theme: parse_canvas_theme(&theme_str),
                        locked: r.get::<_, i64>(6)? != 0,
                        viewport_x: r.get(7)?,
                        viewport_y: r.get(8)?,
                        viewport_zoom: r.get(9)?,
                        created_at: r.get(10)?,
                        updated_at: r.get(11)?,
                    })
                },
            )
            .optional()?
            .ok_or_else(|| AidwError::NotFound(format!("Board {board_id}")))
    }

    pub fn create_board(
        &self,
        project_id: &str,
        name: &str,
        background: BoardBackground,
        theme: CanvasTheme,
    ) -> AidwResult<BoardRecord> {
        let clean = name.trim();
        if clean.is_empty() {
            return Err(AidwError::Validation("Board name cannot be empty".to_string()));
        }
        let max_order: i32 = self
            .conn
            .query_row(
                "SELECT COALESCE(MAX(sort_order), -1) FROM boards WHERE project_id = ?1",
                params![project_id],
                |r| r.get(0),
            )
            .unwrap_or(-1);
        let now = Self::now_iso();
        let board = BoardRecord {
            id: uuid::Uuid::new_v4().to_string(),
            project_id: project_id.to_string(),
            name: clean.to_string(),
            sort_order: max_order + 1,
            background,
            theme,
            locked: false,
            viewport_x: 0.0,
            viewport_y: 0.0,
            viewport_zoom: 1.0,
            created_at: now.clone(),
            updated_at: now,
        };
        let bg_str = serialize_background(&board.background);
        let theme_str = serialize_canvas_theme(&board.theme);
        self.conn.execute(
            "INSERT INTO boards (id, project_id, name, sort_order, background, theme, locked, viewport_x, viewport_y, viewport_zoom, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, 0.0, 0.0, 1.0, ?7, ?8)",
            params![board.id, board.project_id, board.name, board.sort_order, bg_str, theme_str, board.created_at, board.updated_at],
        )?;
        Ok(board)
    }

    pub fn update_board_settings(
        &self,
        board_id: &str,
        name: Option<&str>,
        background: Option<BoardBackground>,
        theme: Option<CanvasTheme>,
        locked: Option<bool>,
        viewport: Option<(f64, f64, f64)>,
    ) -> AidwResult<BoardRecord> {
        let mut board = self.get_board(board_id)?;
        if let Some(n) = name {
            let clean = n.trim();
            if !clean.is_empty() {
                board.name = clean.to_string();
            }
        }
        if let Some(bg) = background {
            board.background = bg;
        }
        if let Some(th) = theme {
            board.theme = th;
        }
        if let Some(lk) = locked {
            board.locked = lk;
        }
        if let Some((vx, vy, vz)) = viewport {
            board.viewport_x = vx;
            board.viewport_y = vy;
            board.viewport_zoom = vz.clamp(0.1, 8.0);
        }
        board.updated_at = Self::now_iso();
        self.conn.execute(
            "UPDATE boards SET name = ?1, background = ?2, theme = ?3, locked = ?4, viewport_x = ?5, viewport_y = ?6, viewport_zoom = ?7, updated_at = ?8 WHERE id = ?9",
            params![
                board.name,
                serialize_background(&board.background),
                serialize_canvas_theme(&board.theme),
                if board.locked { 1 } else { 0 },
                board.viewport_x,
                board.viewport_y,
                board.viewport_zoom,
                board.updated_at,
                board.id
            ],
        )?;
        Ok(board)
    }

    pub fn duplicate_board(&self, board_id: &str) -> AidwResult<BoardRecord> {
        let orig = self.get_board(board_id)?;
        let dup = self.create_board(
            &orig.project_id,
            &format!("{} (Copy)", orig.name),
            orig.background,
            orig.theme,
        )?;
        let objs = self.list_board_objects(board_id)?;
        let now = Self::now_iso();
        for mut o in objs {
            o.id = uuid::Uuid::new_v4().to_string();
            o.board_id = dup.id.clone();
            o.created_at = now.clone();
            o.updated_at = now.clone();
            self.insert_object(&o)?;
        }
        Ok(dup)
    }

    pub fn delete_board(&self, board_id: &str) -> AidwResult<()> {
        let board = self.get_board(board_id)?;
        let count: i64 = self.conn.query_row(
            "SELECT COUNT(*) FROM boards WHERE project_id = ?1",
            params![board.project_id],
            |r| r.get(0),
        )?;
        if count <= 1 {
            return Err(AidwError::Validation(
                "Cannot delete the last remaining board in a project".to_string(),
            ));
        }
        self.conn
            .execute("DELETE FROM boards WHERE id = ?1", params![board_id])?;
        Ok(())
    }

    pub fn list_board_objects(&self, board_id: &str) -> AidwResult<Vec<CanvasObject>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, board_id, page_id, object_type, x, y, width, height, rotation, z_index, visible, locked, group_id, style_json, payload_json, created_at, updated_at FROM objects WHERE board_id = ?1 ORDER BY z_index ASC, created_at ASC",
        )?;
        let rows = stmt.query_map(params![board_id], |r| {
            let type_str: String = r.get(3)?;
            let style_json: String = r.get(13)?;
            let payload_json: String = r.get(14)?;
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, Option<String>>(2)?,
                type_str,
                r.get::<_, f64>(4)?,
                r.get::<_, f64>(5)?,
                r.get::<_, f64>(6)?,
                r.get::<_, f64>(7)?,
                r.get::<_, f64>(8)?,
                r.get::<_, i32>(9)?,
                r.get::<_, i64>(10)? != 0,
                r.get::<_, i64>(11)? != 0,
                r.get::<_, Option<String>>(12)?,
                style_json,
                payload_json,
                r.get::<_, String>(15)?,
                r.get::<_, String>(16)?,
            ))
        })?;

        let mut out = Vec::new();
        for row in rows {
            let (
                id,
                board_id,
                page_id,
                type_str,
                x,
                y,
                width,
                height,
                rotation,
                z_index,
                visible,
                locked,
                group_id,
                style_json,
                payload_json,
                created_at,
                updated_at,
            ) = row?;

            let object_type: ObjectType =
                serde_json::from_str(&format!(r#""{type_str}""#))?;
            let style: ObjectStyle = serde_json::from_str(&style_json)?;
            let payload: ObjectPayload = serde_json::from_str(&payload_json)?;

            out.push(CanvasObject {
                id,
                board_id,
                page_id,
                object_type,
                x,
                y,
                width,
                height,
                rotation,
                z_index,
                visible,
                locked,
                group_id,
                style,
                payload,
                created_at,
                updated_at,
            });
        }
        Ok(out)
    }

    pub fn insert_object(&self, obj: &CanvasObject) -> AidwResult<()> {
        let type_str = serde_json::to_string(&obj.object_type)?
            .trim_matches('"')
            .to_string();
        let style_json = serde_json::to_string(&obj.style)?;
        let payload_json = serde_json::to_string(&obj.payload)?;

        self.conn.execute(
            "INSERT OR REPLACE INTO objects (id, board_id, page_id, object_type, x, y, width, height, rotation, z_index, visible, locked, group_id, style_json, payload_json, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)",
            params![
                obj.id,
                obj.board_id,
                obj.page_id,
                type_str,
                obj.x,
                obj.y,
                obj.width,
                obj.height,
                obj.rotation,
                obj.z_index,
                if obj.visible { 1 } else { 0 },
                if obj.locked { 1 } else { 0 },
                obj.group_id,
                style_json,
                payload_json,
                obj.created_at,
                obj.updated_at
            ],
        )?;
        Ok(())
    }

    pub fn delete_objects(&self, board_id: &str, ids: &[String]) -> AidwResult<()> {
        for id in ids {
            self.conn.execute(
                "DELETE FROM objects WHERE board_id = ?1 AND id = ?2",
                params![board_id, id],
            )?;
        }
        Ok(())
    }

    pub fn replace_board_objects(&self, board_id: &str, objects: &[CanvasObject]) -> AidwResult<()> {
        self.conn.execute(
            "DELETE FROM objects WHERE board_id = ?1",
            params![board_id],
        )?;
        for obj in objects {
            self.insert_object(obj)?;
        }
        Ok(())
    }

    pub fn save_asset(
        &self,
        project_id: &str,
        file_name: &str,
        mime_type: &str,
        bytes: &[u8],
    ) -> AidwResult<AssetRecord> {
        let asset_id = uuid::Uuid::new_v4().to_string();
        let safe_name = file_name
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' { c } else { '_' })
            .collect::<String>();
        let rel = format!("{asset_id}_{safe_name}");
        let target = self.assets_dir.join(&rel);
        std::fs::write(&target, bytes)?;

        let record = AssetRecord {
            id: asset_id,
            project_id: project_id.to_string(),
            file_name: file_name.to_string(),
            mime_type: mime_type.to_string(),
            byte_size: bytes.len() as i64,
            relative_path: rel,
            created_at: Self::now_iso(),
        };
        self.conn.execute(
            "INSERT INTO assets (id, project_id, file_name, mime_type, byte_size, relative_path, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                record.id,
                record.project_id,
                record.file_name,
                record.mime_type,
                record.byte_size,
                record.relative_path,
                record.created_at
            ],
        )?;
        Ok(record)
    }

    pub fn get_asset_bytes(&self, asset_id: &str) -> AidwResult<(AssetRecord, Vec<u8>)> {
        let rec = self
            .conn
            .query_row(
                "SELECT id, project_id, file_name, mime_type, byte_size, relative_path, created_at FROM assets WHERE id = ?1",
                params![asset_id],
                |r| {
                    Ok(AssetRecord {
                        id: r.get(0)?,
                        project_id: r.get(1)?,
                        file_name: r.get(2)?,
                        mime_type: r.get(3)?,
                        byte_size: r.get(4)?,
                        relative_path: r.get(5)?,
                        created_at: r.get(6)?,
                    })
                },
            )
            .optional()?
            .ok_or_else(|| AidwError::NotFound(format!("Asset {asset_id}")))?;
        let full = self.assets_dir.join(&rec.relative_path);
        let bytes = std::fs::read(&full)?;
        Ok((rec, bytes))
    }

    pub fn list_project_assets(&self, project_id: &str) -> AidwResult<Vec<AssetRecord>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, project_id, file_name, mime_type, byte_size, relative_path, created_at FROM assets WHERE project_id = ?1",
        )?;
        let rows = stmt.query_map(params![project_id], |r| {
            Ok(AssetRecord {
                id: r.get(0)?,
                project_id: r.get(1)?,
                file_name: r.get(2)?,
                mime_type: r.get(3)?,
                byte_size: r.get(4)?,
                relative_path: r.get(5)?,
                created_at: r.get(6)?,
            })
        })?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
    }

    pub fn list_templates(&self) -> AidwResult<Vec<TemplateRecord>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, name, category, description, background, objects_json, is_builtin FROM templates ORDER BY is_builtin DESC, name ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            let bg_str: String = r.get(4)?;
            let objs_json: String = r.get(5)?;
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, String>(3)?,
                bg_str,
                objs_json,
                r.get::<_, i64>(6)? != 0,
            ))
        })?;

        let mut out = Vec::new();
        for row in rows {
            let (id, name, category, description, bg_str, objs_json, is_builtin) = row?;
            let objects: Vec<CanvasObject> = serde_json::from_str(&objs_json)?;
            out.push(TemplateRecord {
                id,
                name,
                category,
                description,
                background: parse_background(&bg_str),
                objects,
                is_builtin,
            });
        }
        Ok(out)
    }

    pub fn save_custom_template(
        &self,
        name: &str,
        category: &str,
        description: &str,
        board_id: &str,
    ) -> AidwResult<TemplateRecord> {
        let clean = name.trim();
        if clean.is_empty() {
            return Err(AidwError::Validation("Template name cannot be empty".to_string()));
        }
        let board = self.get_board(board_id)?;
        let objs = self.list_board_objects(board_id)?;
        let tpl = TemplateRecord {
            id: uuid::Uuid::new_v4().to_string(),
            name: clean.to_string(),
            category: category.to_string(),
            description: description.to_string(),
            background: board.background.clone(),
            objects: objs,
            is_builtin: false,
        };
        self.conn.execute(
            "INSERT INTO templates (id, name, category, description, background, objects_json, is_builtin, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7)",
            params![
                tpl.id,
                tpl.name,
                tpl.category,
                tpl.description,
                serialize_background(&tpl.background),
                serde_json::to_string(&tpl.objects)?,
                Self::now_iso()
            ],
        )?;
        Ok(tpl)
    }

    pub fn load_settings(&self) -> AidwResult<AppSettings> {
        let json_str: String = self.conn.query_row(
            "SELECT value_json FROM settings WHERE key = 'app_settings'",
            [],
            |r| r.get(0),
        )?;
        Ok(serde_json::from_str(&json_str)?)
    }

    pub fn save_settings(&self, settings: &AppSettings) -> AidwResult<()> {
        let json_str = serde_json::to_string(settings)?;
        let now = Self::now_iso();
        self.conn.execute(
            "INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('app_settings', ?1, ?2)",
            params![json_str, now],
        )?;
        Ok(())
    }

    pub fn create_recovery_snapshot(&self, project_id: &str) -> AidwResult<RecoveryInfo> {
        let project = self.get_project(project_id)?;
        let boards = self.list_boards(project_id)?;
        let mut all_objects = Vec::new();
        for b in &boards {
            all_objects.extend(self.list_board_objects(&b.id)?);
        }
        let assets = self.list_project_assets(project_id)?;
        let manifest = AidwProjectArchiveManifest {
            format_version: "1.0.0".to_string(),
            exported_at: Self::now_iso(),
            project: project.clone(),
            boards,
            objects: all_objects,
            assets,
        };
        let snap_id = uuid::Uuid::new_v4().to_string();
        let now = Self::now_iso();
        let snap_json = serde_json::to_string(&manifest)?;

        self.conn.execute(
            "INSERT INTO recovery_snapshots (id, project_id, snapshot_json, created_at) VALUES (?1, ?2, ?3, ?4)",
            params![snap_id, project_id, snap_json, now],
        )?;

        // Keep at most 10 most recent snapshots per project
        self.conn.execute(
            "DELETE FROM recovery_snapshots WHERE project_id = ?1 AND id NOT IN (SELECT id FROM recovery_snapshots WHERE project_id = ?1 ORDER BY created_at DESC LIMIT 10)",
            params![project_id],
        )?;

        // Also touch project updated_at
        self.conn.execute(
            "UPDATE projects SET updated_at = ?1 WHERE id = ?2",
            params![now, project_id],
        )?;

        self.get_latest_recovery_info()
    }

    pub fn get_latest_recovery_info(&self) -> AidwResult<RecoveryInfo> {
        let count: usize = self
            .conn
            .query_row("SELECT COUNT(*) FROM recovery_snapshots", [], |r| {
                r.get::<_, i64>(0)
            })
            .unwrap_or(0) as usize;

        let latest: Option<(String, String, String)> = self
            .conn
            .query_row(
                "SELECT rs.project_id, p.name, rs.created_at FROM recovery_snapshots rs INNER JOIN projects p ON p.id = rs.project_id ORDER BY rs.created_at DESC LIMIT 1",
                [],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .optional()?;

        match latest {
            Some((pid, pname, ts)) => Ok(RecoveryInfo {
                has_recovery: true,
                last_saved_at: Some(ts),
                project_id: Some(pid),
                project_name: Some(pname),
                snapshot_count: count,
            }),
            None => Ok(RecoveryInfo {
                has_recovery: false,
                last_saved_at: None,
                project_id: None,
                project_name: None,
                snapshot_count: 0,
            }),
        }
    }

    pub fn restore_latest_recovery(&self, project_id: &str) -> AidwResult<ProjectRecord> {
        let snap_json: String = self
            .conn
            .query_row(
                "SELECT snapshot_json FROM recovery_snapshots WHERE project_id = ?1 ORDER BY created_at DESC LIMIT 1",
                params![project_id],
                |r| r.get(0),
            )
            .optional()?
            .ok_or_else(|| AidwError::NotFound("No recovery snapshot found".to_string()))?;

        let manifest: AidwProjectArchiveManifest = serde_json::from_str(&snap_json)?;
        for b in &manifest.boards {
            self.conn.execute(
                "INSERT OR REPLACE INTO boards (id, project_id, name, sort_order, background, theme, locked, viewport_x, viewport_y, viewport_zoom, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
                params![
                    b.id,
                    b.project_id,
                    b.name,
                    b.sort_order,
                    serialize_background(&b.background),
                    serialize_canvas_theme(&b.theme),
                    if b.locked { 1 } else { 0 },
                    b.viewport_x,
                    b.viewport_y,
                    b.viewport_zoom,
                    b.created_at,
                    b.updated_at
                ],
            )?;
            self.conn
                .execute("DELETE FROM objects WHERE board_id = ?1", params![b.id])?;
        }
        for obj in &manifest.objects {
            self.insert_object(obj)?;
        }
        self.get_project(project_id)
    }

    pub fn export_project_aidw(&self, project_id: &str, out_path: &Path) -> AidwResult<u64> {
        let project = self.get_project(project_id)?;
        let boards = self.list_boards(project_id)?;
        let mut all_objects = Vec::new();
        for b in &boards {
            all_objects.extend(self.list_board_objects(&b.id)?);
        }
        let assets = self.list_project_assets(project_id)?;
        let manifest = AidwProjectArchiveManifest {
            format_version: "1.0.0".to_string(),
            exported_at: Self::now_iso(),
            project,
            boards,
            objects: all_objects,
            assets: assets.clone(),
        };

        let file = std::fs::File::create(out_path)?;
        let mut zip = ZipWriter::new(file);
        let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

        zip.start_file("manifest.json", options)?;
        let manifest_bytes = serde_json::to_vec_pretty(&manifest)?;
        zip.write_all(&manifest_bytes)?;

        for asset in &assets {
            let asset_path = self.assets_dir.join(&asset.relative_path);
            if asset_path.exists() {
                let bytes = std::fs::read(&asset_path)?;
                zip.start_file(format!("assets/{}", asset.relative_path), options)?;
                zip.write_all(&bytes)?;
            }
        }
        zip.finish()?;
        let meta = std::fs::metadata(out_path)?;
        Ok(meta.len())
    }

    pub fn import_project_aidw(&self, workspace_id: &str, archive_path: &Path) -> AidwResult<ProjectRecord> {
        let file = std::fs::File::open(archive_path)?;
        let mut archive = ZipArchive::new(file)?;

        let manifest: AidwProjectArchiveManifest = {
            let mut mf = archive.by_name("manifest.json")?;
            let mut buf = String::new();
            mf.read_to_string(&mut buf)?;
            serde_json::from_str(&buf)?
        };

        let new_project_id = uuid::Uuid::new_v4().to_string();
        let now = Self::now_iso();
        self.conn.execute(
            "INSERT INTO projects (id, workspace_id, folder_id, name, description, archived, created_at, updated_at) VALUES (?1, ?2, NULL, ?3, ?4, 0, ?5, ?6)",
            params![
                new_project_id,
                workspace_id,
                format!("{} (Imported)", manifest.project.name),
                manifest.project.description,
                now,
                now
            ],
        )?;
        self.set_project_tags(&new_project_id, &manifest.project.tags)?;

        // Map old board IDs to fresh board IDs
        let mut board_map = std::collections::HashMap::new();
        for b in &manifest.boards {
            let new_bid = uuid::Uuid::new_v4().to_string();
            board_map.insert(b.id.clone(), new_bid.clone());
            self.conn.execute(
                "INSERT INTO boards (id, project_id, name, sort_order, background, theme, locked, viewport_x, viewport_y, viewport_zoom, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
                params![
                    new_bid,
                    new_project_id,
                    b.name,
                    b.sort_order,
                    serialize_background(&b.background),
                    serialize_canvas_theme(&b.theme),
                    if b.locked { 1 } else { 0 },
                    b.viewport_x,
                    b.viewport_y,
                    b.viewport_zoom,
                    now,
                    now
                ],
            )?;
        }

        // Safely extract assets
        let mut asset_map = std::collections::HashMap::new();
        for i in 0..archive.len() {
            let mut entry = archive.by_index(i)?;
            let name = entry.name().to_string();
            if !is_safe_archive_path(&name) {
                return Err(AidwError::Validation(format!(
                    "Unsafe archive entry path: {name}"
                )));
            }
            if let Some(rel) = name.strip_prefix("assets/") {
                if let Some(orig_asset) = manifest.assets.iter().find(|a| a.relative_path == rel) {
                    let mut bytes = Vec::new();
                    entry.read_to_end(&mut bytes)?;
                    let saved = self.save_asset(
                        &new_project_id,
                        &orig_asset.file_name,
                        &orig_asset.mime_type,
                        &bytes,
                    )?;
                    asset_map.insert(orig_asset.id.clone(), saved.id);
                }
            }
        }

        for mut obj in manifest.objects {
            if let Some(new_bid) = board_map.get(&obj.board_id) {
                obj.id = uuid::Uuid::new_v4().to_string();
                obj.board_id = new_bid.clone();
                match &mut obj.payload {
                    ObjectPayload::Image { asset_id, .. }
                    | ObjectPayload::PdfPage { asset_id, .. }
                    | ObjectPayload::Media { asset_id, .. } => {
                        if let Some(mapped) = asset_map.get(asset_id) {
                            *asset_id = mapped.clone();
                        }
                    }
                    _ => {}
                }
                self.insert_object(&obj)?;
            }
        }

        self.get_project(&new_project_id)
    }

    pub fn log_ai_session(
        &self,
        board_id: &str,
        provider: &str,
        mode: &str,
        prompt: &str,
        summary: &str,
        approved: bool,
    ) -> AidwResult<()> {
        self.conn.execute(
            "INSERT INTO ai_sessions (id, board_id, provider, mode, prompt, response_summary, approved, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            params![
                uuid::Uuid::new_v4().to_string(),
                board_id,
                provider,
                mode,
                prompt,
                summary,
                if approved { 1 } else { 0 },
                Self::now_iso()
            ],
        )?;
        Ok(())
    }
}

fn parse_background(s: &str) -> BoardBackground {
    match s {
        "plain" => BoardBackground::Plain,
        "dotted" => BoardBackground::Dotted,
        "ruled" => BoardBackground::Ruled,
        _ => BoardBackground::Grid,
    }
}

fn serialize_background(bg: &BoardBackground) -> &'static str {
    match bg {
        BoardBackground::Plain => "plain",
        BoardBackground::Grid => "grid",
        BoardBackground::Dotted => "dotted",
        BoardBackground::Ruled => "ruled",
    }
}

fn parse_canvas_theme(s: &str) -> CanvasTheme {
    match s {
        "dark" => CanvasTheme::Dark,
        _ => CanvasTheme::Light,
    }
}

fn serialize_canvas_theme(t: &CanvasTheme) -> &'static str {
    match t {
        CanvasTheme::Light => "light",
        CanvasTheme::Dark => "dark",
    }
}
