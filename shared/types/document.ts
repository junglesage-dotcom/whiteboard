export type BoardBackground = "plain" | "grid" | "dotted" | "ruled";
export type CanvasTheme = "light" | "dark";
export type AppTheme = "light" | "dark" | "system";

export type ObjectType =
  | "stroke"
  | "shape"
  | "text"
  | "image"
  | "pdf_page"
  | "diagram_node"
  | "connector"
  | "chart"
  | "math"
  | "audio"
  | "video"
  | "annotation"
  | "frame";

export type StrokeTool =
  | "pen"
  | "pencil"
  | "brush"
  | "marker"
  | "highlighter"
  | "line"
  | "arrow";

export type ShapeKind =
  | "rectangle"
  | "square"
  | "circle"
  | "ellipse"
  | "triangle"
  | "diamond"
  | "polygon"
  | "line"
  | "arrow"
  | "callout"
  | "flowchart_process"
  | "flowchart_decision"
  | "flowchart_terminator";

export type LineStyle = "solid" | "dashed" | "dotted";

export interface ObjectStyle {
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  opacity: number;
  lineStyle: LineStyle;
  fontSize: number;
  fontFamily: string;
  fontWeight: "normal" | "bold";
  fontStyle: "normal" | "italic";
  textAlign: "left" | "center" | "right";
  textColor: string;
  highlightColor?: string | null;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ChartSeries {
  name: string;
  values: number[];
  color?: string | null;
}

export type ObjectPayload =
  | {
      kind: "stroke";
      tool: StrokeTool;
      points: number[];
      pressures?: number[] | null;
      smoothing: number;
    }
  | {
      kind: "shape";
      shapeKind: ShapeKind;
      label?: string | null;
      cornerRadius?: number | null;
      sides?: number | null;
    }
  | {
      kind: "text";
      content: string;
      listType?: "none" | "bullet" | "numbered" | null;
      underline?: boolean | null;
      link?: string | null;
    }
  | {
      kind: "image";
      assetId: string;
      mimeType: string;
      naturalWidth: number;
      naturalHeight: number;
      crop?: CropRect | null;
    }
  | {
      kind: "pdf_page";
      assetId: string;
      fileName: string;
      pageNumber: number;
      totalPages: number;
    }
  | {
      kind: "diagram_node";
      nodeKind: "concept" | "org" | "uml_class" | "timeline" | "mindmap";
      title: string;
      subtitle?: string | null;
    }
  | {
      kind: "connector";
      fromObjectId?: string | null;
      toObjectId?: string | null;
      fromPoint: Point2D;
      toPoint: Point2D;
      route: "straight" | "orthogonal" | "curved";
      arrowStart?: boolean | null;
      arrowEnd?: boolean | null;
      label?: string | null;
    }
  | {
      kind: "math";
      latex: string;
      displayMode: boolean;
    }
  | {
      kind: "chart";
      chartType: "bar" | "line" | "pie" | "scatter" | "histogram" | "area";
      title: string;
      labels: string[];
      series: ChartSeries[];
    }
  | {
      kind: "frame";
      title: string;
      slideOrder: number;
      presenterNotes?: string | null;
    }
  | {
      kind: "annotation";
      targetObjectId?: string | null;
      note: string;
      author?: string | null;
      resolved: boolean;
    }
  | {
      kind: "media";
      mediaKind: "audio" | "video";
      assetId: string;
      fileName: string;
      mimeType: string;
      durationSeconds?: number | null;
    };

export interface CanvasObject {
  id: string;
  boardId: string;
  pageId?: string | null;
  type: ObjectType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  visible: boolean;
  locked: boolean;
  groupId?: string | null;
  style: ObjectStyle;
  payload: ObjectPayload;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface FolderRecord {
  id: string;
  workspaceId: string;
  parentId?: string | null;
  name: string;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  workspaceId: string;
  folderId?: string | null;
  name: string;
  description: string;
  tags: string[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BoardRecord {
  id: string;
  projectId: string;
  name: string;
  sortOrder: number;
  background: BoardBackground;
  theme: CanvasTheme;
  locked: boolean;
  viewportX: number;
  viewportY: number;
  viewportZoom: number;
  createdAt: string;
  updatedAt: string;
}

export interface AssetRecord {
  id: string;
  projectId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  relativePath: string;
  createdAt: string;
}

export interface TemplateRecord {
  id: string;
  name: string;
  category: string;
  description: string;
  background: BoardBackground;
  objects: CanvasObject[];
  isBuiltin: boolean;
}

export interface BoardSnapshot {
  board: BoardRecord;
  objects: CanvasObject[];
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string | null;
  redoLabel?: string | null;
}

export interface RecoveryInfo {
  hasRecovery: boolean;
  lastSavedAt?: string | null;
  projectId?: string | null;
  projectName?: string | null;
  snapshotCount: number;
}
