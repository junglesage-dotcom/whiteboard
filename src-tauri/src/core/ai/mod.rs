use serde::{Deserialize, Serialize};

use crate::core::objects::{ObjectPayload, ObjectStyle, ObjectType, Point2D, ShapeKind};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiProposalRequest {
    pub board_id: String,
    pub prompt: String,
    pub mode: String,
    #[serde(default)]
    pub selected_object_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProposedObject {
    #[serde(rename = "boardId")]
    pub board_id: String,
    #[serde(rename = "pageId")]
    pub page_id: Option<String>,
    #[serde(rename = "type")]
    pub object_type: ObjectType,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub rotation: f64,
    #[serde(rename = "zIndex")]
    pub z_index: i32,
    pub visible: bool,
    pub locked: bool,
    #[serde(rename = "groupId")]
    pub group_id: Option<String>,
    pub style: ObjectStyle,
    pub payload: ObjectPayload,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiProposalResponse {
    pub proposal_id: String,
    pub summary: String,
    pub provider_used: String,
    pub requires_approval: bool,
    pub proposed_objects: Vec<ProposedObject>,
}

pub trait AiProvider {
    fn name(&self) -> &'static str;
    fn generate_proposal(&self, req: &AiProposalRequest) -> AiProposalResponse;
}

/// Offline structured instructional & diagram assistant (requires explicit user approval before canvas commit).
pub struct OfflineStructuredAssistant;

impl AiProvider for OfflineStructuredAssistant {
    fn name(&self) -> &'static str {
        "offline_assistant"
    }

    fn generate_proposal(&self, req: &AiProposalRequest) -> AiProposalResponse {
        let topic = if req.prompt.trim().is_empty() {
            "Topic Overview".to_string()
        } else {
            req.prompt.trim().to_string()
        };
        let proposal_id = uuid::Uuid::new_v4().to_string();
        let base_style = ObjectStyle::default();
        let mut proposed_objects = Vec::new();

        match req.mode.as_str() {
            "mind_map" => {
                proposed_objects.push(ProposedObject {
                    board_id: req.board_id.clone(),
                    page_id: None,
                    object_type: ObjectType::DiagramNode,
                    x: 420.0,
                    y: 260.0,
                    width: 240.0,
                    height: 84.0,
                    rotation: 0.0,
                    z_index: 10,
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
                        title: topic.clone(),
                        subtitle: Some("Core Concept".to_string()),
                    },
                });
                let branches = [
                    ("Key Principles", 120.0, 120.0, "#2563eb", "#eff6ff"),
                    ("Examples & Practice", 740.0, 120.0, "#059669", "#ecfdf5"),
                    ("Open Questions", 120.0, 420.0, "#d97706", "#fffbeb"),
                    ("Summary & Takeaways", 740.0, 420.0, "#dc2626", "#fef2f2"),
                ];
                for (idx, (title, bx, by, stroke, fill)) in branches.iter().enumerate() {
                    proposed_objects.push(ProposedObject {
                        board_id: req.board_id.clone(),
                        page_id: None,
                        object_type: ObjectType::DiagramNode,
                        x: *bx,
                        y: *by,
                        width: 210.0,
                        height: 70.0,
                        rotation: 0.0,
                        z_index: 11 + idx as i32,
                        visible: true,
                        locked: false,
                        group_id: None,
                        style: ObjectStyle {
                            stroke_color: (*stroke).to_string(),
                            fill_color: (*fill).to_string(),
                            ..base_style.clone()
                        },
                        payload: ObjectPayload::DiagramNode {
                            node_kind: "concept".to_string(),
                            title: (*title).to_string(),
                            subtitle: Some(format!("Related to {topic}")),
                        },
                    });
                    proposed_objects.push(ProposedObject {
                        board_id: req.board_id.clone(),
                        page_id: None,
                        object_type: ObjectType::Connector,
                        x: 0.0,
                        y: 0.0,
                        width: 10.0,
                        height: 10.0,
                        rotation: 0.0,
                        z_index: 9,
                        visible: true,
                        locked: false,
                        group_id: None,
                        style: ObjectStyle {
                            stroke_color: "#64748b".to_string(),
                            stroke_width: 2.0,
                            ..base_style.clone()
                        },
                        payload: ObjectPayload::Connector {
                            from_object_id: None,
                            to_object_id: None,
                            from_point: Point2D { x: 540.0, y: 302.0 },
                            to_point: Point2D {
                                x: bx + 105.0,
                                y: by + 35.0,
                            },
                            route: "straight".to_string(),
                            arrow_start: Some(false),
                            arrow_end: Some(true),
                            label: None,
                        },
                    });
                }
            }
            "flowchart" => {
                let steps = [
                    ("1. Input / Problem", ShapeKind::FlowchartTerminator, 120.0, "#0284c7", "#e0f2fe"),
                    ("2. Analyze & Plan", ShapeKind::FlowchartProcess, 240.0, "#2563eb", "#eff6ff"),
                    ("3. Verify Criteria?", ShapeKind::FlowchartDecision, 360.0, "#d97706", "#fef3c7"),
                    ("4. Final Output", ShapeKind::FlowchartTerminator, 500.0, "#059669", "#ecfdf5"),
                ];
                for (i, (label, kind, y, stroke, fill)) in steps.iter().enumerate() {
                    proposed_objects.push(ProposedObject {
                        board_id: req.board_id.clone(),
                        page_id: None,
                        object_type: ObjectType::Shape,
                        x: 340.0,
                        y: *y,
                        width: 240.0,
                        height: if matches!(kind, ShapeKind::FlowchartDecision) {
                            100.0
                        } else {
                            70.0
                        },
                        rotation: 0.0,
                        z_index: 10 + i as i32,
                        visible: true,
                        locked: false,
                        group_id: None,
                        style: ObjectStyle {
                            stroke_color: (*stroke).to_string(),
                            fill_color: (*fill).to_string(),
                            ..base_style.clone()
                        },
                        payload: ObjectPayload::Shape {
                            shape_kind: kind.clone(),
                            label: Some(format!("{label}: {topic}")),
                            corner_radius: Some(12.0),
                            sides: None,
                        },
                    });
                }
            }
            "math_steps" => {
                proposed_objects.push(ProposedObject {
                    board_id: req.board_id.clone(),
                    page_id: None,
                    object_type: ObjectType::Math,
                    x: 180.0,
                    y: 160.0,
                    width: 480.0,
                    height: 110.0,
                    rotation: 0.0,
                    z_index: 10,
                    visible: true,
                    locked: false,
                    group_id: None,
                    style: ObjectStyle {
                        fill_color: "#eff6ff".to_string(),
                        stroke_color: "#3b82f6".to_string(),
                        ..base_style.clone()
                    },
                    payload: ObjectPayload::Math {
                        latex: r"f(x) = ax^2 + bx + c \implies x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}".to_string(),
                        display_mode: true,
                    },
                });
                proposed_objects.push(ProposedObject {
                    board_id: req.board_id.clone(),
                    page_id: None,
                    object_type: ObjectType::Text,
                    x: 180.0,
                    y: 290.0,
                    width: 480.0,
                    height: 100.0,
                    rotation: 0.0,
                    z_index: 11,
                    visible: true,
                    locked: false,
                    group_id: None,
                    style: base_style,
                    payload: ObjectPayload::Text {
                        content: format!(
                            "Guided Steps for: {topic}\n1. Identify coefficients\n2. Compute discriminant\n3. Verify roots on graph"
                        ),
                        list_type: None,
                        underline: None,
                        link: None,
                    },
                });
            }
            _ => {
                // lesson_outline / summary
                proposed_objects.push(ProposedObject {
                    board_id: req.board_id.clone(),
                    page_id: None,
                    object_type: ObjectType::Text,
                    x: 160.0,
                    y: 140.0,
                    width: 540.0,
                    height: 220.0,
                    rotation: 0.0,
                    z_index: 10,
                    visible: true,
                    locked: false,
                    group_id: None,
                    style: ObjectStyle {
                        font_size: 18.0,
                        fill_color: "#f8fafc".to_string(),
                        stroke_color: "#cbd5e1".to_string(),
                        ..base_style
                    },
                    payload: ObjectPayload::Text {
                        content: format!(
                            "Lesson Outline: {topic}\n\n• Objectives & Motivation\n• Core Concept Breakdown\n• Worked Example\n• Student Exercise & Recap"
                        ),
                        list_type: Some("bullet".to_string()),
                        underline: None,
                        link: None,
                    },
                });
            }
        }

        AiProposalResponse {
            proposal_id,
            summary: format!(
                "Prepared {} canvas object(s) for \"{topic}\" ({}) — awaiting user approval.",
                proposed_objects.len(),
                req.mode
            ),
            provider_used: self.name().to_string(),
            requires_approval: true,
            proposed_objects,
        }
    }
}
