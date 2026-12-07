use serde::{Deserialize, Serialize};

use crate::core::canvas::BoardBackground;
use crate::core::objects::{
    CanvasObject, LineStyle, ObjectPayload, ObjectStyle, ObjectType, Point2D, ShapeKind,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceRecord {
    pub id: String,
    pub name: String,
    pub description: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderRecord {
    pub id: String,
    pub workspace_id: String,
    pub parent_id: Option<String>,
    pub name: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRecord {
    pub id: String,
    pub workspace_id: String,
    pub folder_id: Option<String>,
    pub name: String,
    pub description: String,
    pub tags: Vec<String>,
    pub archived: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateRecord {
    pub id: String,
    pub name: String,
    pub category: String,
    pub description: String,
    pub background: BoardBackground,
    pub objects: Vec<CanvasObject>,
    pub is_builtin: bool,
}

pub fn builtin_templates(now: &str) -> Vec<TemplateRecord> {
    let base_style = ObjectStyle::default();

    let lesson_objects = vec![
        CanvasObject {
            id: "tpl-lesson-frame".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::Frame,
            x: 80.0,
            y: 60.0,
            width: 960.0,
            height: 580.0,
            rotation: 0.0,
            z_index: 0,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                stroke_color: "#2563eb".to_string(),
                fill_color: "#ffffff".to_string(),
                stroke_width: 2.0,
                ..base_style.clone()
            },
            payload: ObjectPayload::Frame {
                title: "Slide 1: Lesson Overview".to_string(),
                slide_order: 1,
                presenter_notes: Some("Introduce learning objectives and worked example.".to_string()),
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        CanvasObject {
            id: "tpl-lesson-title".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::Text,
            x: 120.0,
            y: 110.0,
            width: 560.0,
            height: 60.0,
            rotation: 0.0,
            z_index: 1,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                font_size: 28.0,
                font_weight: "bold".to_string(),
                text_color: "#0f172a".to_string(),
                ..base_style.clone()
            },
            payload: ObjectPayload::Text {
                content: "Lesson Title & Learning Objectives".to_string(),
                list_type: None,
                underline: None,
                link: None,
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        CanvasObject {
            id: "tpl-lesson-math".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::Math,
            x: 120.0,
            y: 220.0,
            width: 400.0,
            height: 110.0,
            rotation: 0.0,
            z_index: 2,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                fill_color: "#eff6ff".to_string(),
                stroke_color: "#93c5fd".to_string(),
                ..base_style.clone()
            },
            payload: ObjectPayload::Math {
                latex: r"\int_{a}^{b} f'(x)\,dx = f(b) - f(a)".to_string(),
                display_mode: true,
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
    ];

    let flowchart_objects = vec![
        CanvasObject {
            id: "tpl-flow-start".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::Shape,
            x: 180.0,
            y: 120.0,
            width: 180.0,
            height: 64.0,
            rotation: 0.0,
            z_index: 1,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                stroke_color: "#0284c7".to_string(),
                fill_color: "#e0f2fe".to_string(),
                ..base_style.clone()
            },
            payload: ObjectPayload::Shape {
                shape_kind: ShapeKind::FlowchartTerminator,
                label: Some("Start Process".to_string()),
                corner_radius: Some(32.0),
                sides: None,
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        CanvasObject {
            id: "tpl-flow-conn".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::Connector,
            x: 270.0,
            y: 184.0,
            width: 10.0,
            height: 76.0,
            rotation: 0.0,
            z_index: 2,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                stroke_color: "#334155".to_string(),
                stroke_width: 2.0,
                line_style: LineStyle::Solid,
                ..base_style.clone()
            },
            payload: ObjectPayload::Connector {
                from_object_id: Some("tpl-flow-start".to_string()),
                to_object_id: Some("tpl-flow-decision".to_string()),
                from_point: Point2D { x: 270.0, y: 184.0 },
                to_point: Point2D { x: 270.0, y: 260.0 },
                route: "straight".to_string(),
                arrow_start: Some(false),
                arrow_end: Some(true),
                label: None,
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        CanvasObject {
            id: "tpl-flow-decision".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::Shape,
            x: 180.0,
            y: 260.0,
            width: 180.0,
            height: 110.0,
            rotation: 0.0,
            z_index: 3,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                stroke_color: "#d97706".to_string(),
                fill_color: "#fef3c7".to_string(),
                ..base_style.clone()
            },
            payload: ObjectPayload::Shape {
                shape_kind: ShapeKind::FlowchartDecision,
                label: Some("Valid Input?".to_string()),
                corner_radius: None,
                sides: None,
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
    ];

    let mindmap_objects = vec![
        CanvasObject {
            id: "tpl-mm-center".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::DiagramNode,
            x: 340.0,
            y: 240.0,
            width: 220.0,
            height: 86.0,
            rotation: 0.0,
            z_index: 1,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                stroke_color: "#7c3aed".to_string(),
                fill_color: "#f5f3ff".to_string(),
                ..base_style.clone()
            },
            payload: ObjectPayload::DiagramNode {
                node_kind: "mindmap".to_string(),
                title: "Central Concept".to_string(),
                subtitle: Some("Main Research Topic".to_string()),
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        CanvasObject {
            id: "tpl-mm-branch-1".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::DiagramNode,
            x: 100.0,
            y: 120.0,
            width: 180.0,
            height: 70.0,
            rotation: 0.0,
            z_index: 2,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                stroke_color: "#059669".to_string(),
                fill_color: "#ecfdf5".to_string(),
                ..base_style.clone()
            },
            payload: ObjectPayload::DiagramNode {
                node_kind: "concept".to_string(),
                title: "Hypothesis A".to_string(),
                subtitle: Some("Evidence & notes".to_string()),
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
        CanvasObject {
            id: "tpl-mm-branch-2".to_string(),
            board_id: "template".to_string(),
            page_id: None,
            object_type: ObjectType::DiagramNode,
            x: 620.0,
            y: 120.0,
            width: 180.0,
            height: 70.0,
            rotation: 0.0,
            z_index: 3,
            visible: true,
            locked: false,
            group_id: None,
            style: ObjectStyle {
                stroke_color: "#2563eb".to_string(),
                fill_color: "#eff6ff".to_string(),
                ..base_style
            },
            payload: ObjectPayload::DiagramNode {
                node_kind: "concept".to_string(),
                title: "Methodology".to_string(),
                subtitle: Some("Experiment setup".to_string()),
            },
            created_at: now.to_string(),
            updated_at: now.to_string(),
        },
    ];

    vec![
        TemplateRecord {
            id: "builtin-classroom-lesson".to_string(),
            name: "Classroom Lesson".to_string(),
            category: "Education".to_string(),
            description: "Structured slide frame with lesson title and mathematical formula block.".to_string(),
            background: BoardBackground::Ruled,
            objects: lesson_objects,
            is_builtin: true,
        },
        TemplateRecord {
            id: "builtin-flowchart".to_string(),
            name: "Process Flowchart".to_string(),
            category: "Diagramming".to_string(),
            description: "Flowchart starter with terminator, decision node, and connector.".to_string(),
            background: BoardBackground::Grid,
            objects: flowchart_objects,
            is_builtin: true,
        },
        TemplateRecord {
            id: "builtin-mindmap".to_string(),
            name: "Research Mind Map".to_string(),
            category: "Research".to_string(),
            description: "Central concept node with connected research branches.".to_string(),
            background: BoardBackground::Dotted,
            objects: mindmap_objects,
            is_builtin: true,
        },
    ]
}
