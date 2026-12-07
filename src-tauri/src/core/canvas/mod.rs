use serde::{Deserialize, Serialize};

use crate::core::geometry::BoundingBox;
use crate::core::objects::CanvasObject;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum BoardBackground {
    Plain,
    Grid,
    Dotted,
    Ruled,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum CanvasTheme {
    Light,
    Dark,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BoardRecord {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub sort_order: i32,
    pub background: BoardBackground,
    pub theme: CanvasTheme,
    pub locked: bool,
    pub viewport_x: f64,
    pub viewport_y: f64,
    pub viewport_zoom: f64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BoardSnapshot {
    pub board: BoardRecord,
    pub objects: Vec<CanvasObject>,
    pub can_undo: bool,
    pub can_redo: bool,
    pub undo_label: Option<String>,
    pub redo_label: Option<String>,
}

pub fn cull_objects_to_viewport<'a>(
    objects: &'a [CanvasObject],
    viewport: &BoundingBox,
    padding: f64,
) -> Vec<&'a CanvasObject> {
    let expanded = BoundingBox {
        x: viewport.x - padding,
        y: viewport.y - padding,
        width: viewport.width + padding * 2.0,
        height: viewport.height + padding * 2.0,
    };

    objects
        .iter()
        .filter(|obj| {
            if !obj.visible {
                return false;
            }
            let obj_box = BoundingBox {
                x: obj.x,
                y: obj.y,
                width: obj.width,
                height: obj.height,
            };
            expanded.intersects(&obj_box)
        })
        .collect()
}
