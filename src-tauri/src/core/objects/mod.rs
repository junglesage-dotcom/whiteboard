use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ObjectType {
    Stroke,
    Shape,
    Text,
    Image,
    PdfPage,
    DiagramNode,
    Connector,
    Chart,
    Math,
    Audio,
    Video,
    Annotation,
    Frame,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum StrokeTool {
    Pen,
    Pencil,
    Brush,
    Marker,
    Highlighter,
    Line,
    Arrow,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ShapeKind {
    Rectangle,
    Square,
    Circle,
    Ellipse,
    Triangle,
    Diamond,
    Polygon,
    Line,
    Arrow,
    Callout,
    FlowchartProcess,
    FlowchartDecision,
    FlowchartTerminator,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum LineStyle {
    Solid,
    Dashed,
    Dotted,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ObjectStyle {
    pub stroke_color: String,
    pub fill_color: String,
    pub stroke_width: f64,
    pub opacity: f64,
    pub line_style: LineStyle,
    pub font_size: f64,
    pub font_family: String,
    pub font_weight: String,
    pub font_style: String,
    pub text_align: String,
    pub text_color: String,
    #[serde(default)]
    pub highlight_color: Option<String>,
}

impl Default for ObjectStyle {
    fn default() -> Self {
        Self {
            stroke_color: "#1e293b".to_string(),
            fill_color: "transparent".to_string(),
            stroke_width: 2.5,
            opacity: 1.0,
            line_style: LineStyle::Solid,
            font_size: 18.0,
            font_family: "Inter, Segoe UI, sans-serif".to_string(),
            font_weight: "normal".to_string(),
            font_style: "normal".to_string(),
            text_align: "left".to_string(),
            text_color: "#0f172a".to_string(),
            highlight_color: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Point2D {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct CropRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ChartSeries {
    pub name: String,
    pub values: Vec<f64>,
    #[serde(default)]
    pub color: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum ObjectPayload {
    Stroke {
        tool: StrokeTool,
        points: Vec<f64>,
        #[serde(default)]
        pressures: Option<Vec<f64>>,
        smoothing: f64,
    },
    Shape {
        #[serde(rename = "shapeKind")]
        shape_kind: ShapeKind,
        #[serde(default)]
        label: Option<String>,
        #[serde(default, rename = "cornerRadius")]
        corner_radius: Option<f64>,
        #[serde(default)]
        sides: Option<u32>,
    },
    Text {
        content: String,
        #[serde(default, rename = "listType")]
        list_type: Option<String>,
        #[serde(default)]
        underline: Option<bool>,
        #[serde(default)]
        link: Option<String>,
    },
    Image {
        #[serde(rename = "assetId")]
        asset_id: String,
        #[serde(rename = "mimeType")]
        mime_type: String,
        #[serde(rename = "naturalWidth")]
        natural_width: f64,
        #[serde(rename = "naturalHeight")]
        natural_height: f64,
        #[serde(default)]
        crop: Option<CropRect>,
    },
    PdfPage {
        #[serde(rename = "assetId")]
        asset_id: String,
        #[serde(rename = "fileName")]
        file_name: String,
        #[serde(rename = "pageNumber")]
        page_number: u32,
        #[serde(rename = "totalPages")]
        total_pages: u32,
    },
    DiagramNode {
        #[serde(rename = "nodeKind")]
        node_kind: String,
        title: String,
        #[serde(default)]
        subtitle: Option<String>,
    },
    Connector {
        #[serde(default, rename = "fromObjectId")]
        from_object_id: Option<String>,
        #[serde(default, rename = "toObjectId")]
        to_object_id: Option<String>,
        #[serde(rename = "fromPoint")]
        from_point: Point2D,
        #[serde(rename = "toPoint")]
        to_point: Point2D,
        route: String,
        #[serde(default, rename = "arrowStart")]
        arrow_start: Option<bool>,
        #[serde(default, rename = "arrowEnd")]
        arrow_end: Option<bool>,
        #[serde(default)]
        label: Option<String>,
    },
    Math {
        latex: String,
        #[serde(rename = "displayMode")]
        display_mode: bool,
    },
    Chart {
        #[serde(rename = "chartType")]
        chart_type: String,
        title: String,
        labels: Vec<String>,
        series: Vec<ChartSeries>,
    },
    Frame {
        title: String,
        #[serde(rename = "slideOrder")]
        slide_order: i32,
        #[serde(default, rename = "presenterNotes")]
        presenter_notes: Option<String>,
    },
    Annotation {
        #[serde(default, rename = "targetObjectId")]
        target_object_id: Option<String>,
        note: String,
        #[serde(default)]
        author: Option<String>,
        resolved: bool,
    },
    Media {
        #[serde(rename = "mediaKind")]
        media_kind: String,
        #[serde(rename = "assetId")]
        asset_id: String,
        #[serde(rename = "fileName")]
        file_name: String,
        #[serde(rename = "mimeType")]
        mime_type: String,
        #[serde(default, rename = "durationSeconds")]
        duration_seconds: Option<f64>,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CanvasObject {
    pub id: String,
    pub board_id: String,
    #[serde(default)]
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
    #[serde(default)]
    pub group_id: Option<String>,
    pub style: ObjectStyle,
    pub payload: ObjectPayload,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ObjectStylePatch {
    pub stroke_color: Option<String>,
    pub fill_color: Option<String>,
    pub stroke_width: Option<f64>,
    pub opacity: Option<f64>,
    pub line_style: Option<LineStyle>,
    pub font_size: Option<f64>,
    pub font_family: Option<String>,
    pub font_weight: Option<String>,
    pub font_style: Option<String>,
    pub text_align: Option<String>,
    pub text_color: Option<String>,
    pub highlight_color: Option<Option<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct UpdateObjectPatch {
    pub x: Option<f64>,
    pub y: Option<f64>,
    pub width: Option<f64>,
    pub height: Option<f64>,
    pub rotation: Option<f64>,
    pub z_index: Option<i32>,
    pub visible: Option<bool>,
    pub locked: Option<bool>,
    pub group_id: Option<Option<String>>,
    pub style: Option<ObjectStylePatch>,
    pub payload: Option<ObjectPayload>,
}

impl CanvasObject {
    pub fn apply_patch(&mut self, patch: &UpdateObjectPatch, now: &str) {
        if let Some(x) = patch.x {
            self.x = x;
        }
        if let Some(y) = patch.y {
            self.y = y;
        }
        if let Some(w) = patch.width {
            self.width = w.max(1.0);
        }
        if let Some(h) = patch.height {
            self.height = h.max(1.0);
        }
        if let Some(rot) = patch.rotation {
            self.rotation = rot;
        }
        if let Some(z) = patch.z_index {
            self.z_index = z;
        }
        if let Some(v) = patch.visible {
            self.visible = v;
        }
        if let Some(l) = patch.locked {
            self.locked = l;
        }
        if let Some(ref gid) = patch.group_id {
            self.group_id = gid.clone();
        }
        if let Some(ref style_patch) = patch.style {
            if let Some(ref c) = style_patch.stroke_color {
                self.style.stroke_color = c.clone();
            }
            if let Some(ref c) = style_patch.fill_color {
                self.style.fill_color = c.clone();
            }
            if let Some(w) = style_patch.stroke_width {
                self.style.stroke_width = w.clamp(0.5, 120.0);
            }
            if let Some(o) = style_patch.opacity {
                self.style.opacity = o.clamp(0.0, 1.0);
            }
            if let Some(ref ls) = style_patch.line_style {
                self.style.line_style = ls.clone();
            }
            if let Some(fs) = style_patch.font_size {
                self.style.font_size = fs.clamp(6.0, 200.0);
            }
            if let Some(ref ff) = style_patch.font_family {
                self.style.font_family = ff.clone();
            }
            if let Some(ref fw) = style_patch.font_weight {
                self.style.font_weight = fw.clone();
            }
            if let Some(ref fs) = style_patch.font_style {
                self.style.font_style = fs.clone();
            }
            if let Some(ref ta) = style_patch.text_align {
                self.style.text_align = ta.clone();
            }
            if let Some(ref tc) = style_patch.text_color {
                self.style.text_color = tc.clone();
            }
            if let Some(ref hc) = style_patch.highlight_color {
                self.style.highlight_color = hc.clone();
            }
        }
        if let Some(ref payload) = patch.payload {
            self.payload = payload.clone();
        }
        self.updated_at = now.to_string();
    }
}
