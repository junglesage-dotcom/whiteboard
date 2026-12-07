import { z } from "zod";

export const objectStyleSchema = z.object({
  strokeColor: z.string(),
  fillColor: z.string(),
  strokeWidth: z.number().min(0.5).max(120),
  opacity: z.number().min(0).max(1),
  lineStyle: z.enum(["solid", "dashed", "dotted"]),
  fontSize: z.number().min(6).max(200),
  fontFamily: z.string(),
  fontWeight: z.enum(["normal", "bold"]),
  fontStyle: z.enum(["normal", "italic"]),
  textAlign: z.enum(["left", "center", "right"]),
  textColor: z.string(),
  highlightColor: z.string().nullable().optional(),
});

export const point2DSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const objectPayloadSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("stroke"),
    tool: z.enum(["pen", "pencil", "brush", "marker", "highlighter", "line", "arrow"]),
    points: z.array(z.number()),
    pressures: z.array(z.number()).nullable().optional(),
    smoothing: z.number(),
  }),
  z.object({
    kind: z.literal("shape"),
    shapeKind: z.enum([
      "rectangle",
      "square",
      "circle",
      "ellipse",
      "triangle",
      "diamond",
      "polygon",
      "line",
      "arrow",
      "callout",
      "flowchart_process",
      "flowchart_decision",
      "flowchart_terminator",
    ]),
    label: z.string().nullable().optional(),
    cornerRadius: z.number().nullable().optional(),
    sides: z.number().nullable().optional(),
  }),
  z.object({
    kind: z.literal("text"),
    content: z.string(),
    listType: z.enum(["none", "bullet", "numbered"]).nullable().optional(),
    underline: z.boolean().nullable().optional(),
    link: z.string().nullable().optional(),
  }),
  z.object({
    kind: z.literal("image"),
    assetId: z.string(),
    mimeType: z.string(),
    naturalWidth: z.number(),
    naturalHeight: z.number(),
    crop: z
      .object({
        x: z.number(),
        y: z.number(),
        width: z.number(),
        height: z.number(),
      })
      .nullable()
      .optional(),
  }),
  z.object({
    kind: z.literal("pdf_page"),
    assetId: z.string(),
    fileName: z.string(),
    pageNumber: z.number().int().min(1),
    totalPages: z.number().int().min(1),
  }),
  z.object({
    kind: z.literal("diagram_node"),
    nodeKind: z.enum(["concept", "org", "uml_class", "timeline", "mindmap"]),
    title: z.string(),
    subtitle: z.string().nullable().optional(),
  }),
  z.object({
    kind: z.literal("connector"),
    fromObjectId: z.string().nullable().optional(),
    toObjectId: z.string().nullable().optional(),
    fromPoint: point2DSchema,
    toPoint: point2DSchema,
    route: z.enum(["straight", "orthogonal", "curved"]),
    arrowStart: z.boolean().nullable().optional(),
    arrowEnd: z.boolean().nullable().optional(),
    label: z.string().nullable().optional(),
  }),
  z.object({
    kind: z.literal("math"),
    latex: z.string(),
    displayMode: z.boolean(),
  }),
  z.object({
    kind: z.literal("chart"),
    chartType: z.enum(["bar", "line", "pie", "scatter", "histogram", "area"]),
    title: z.string(),
    labels: z.array(z.string()),
    series: z.array(
      z.object({
        name: z.string(),
        values: z.array(z.number()),
        color: z.string().nullable().optional(),
      })
    ),
  }),
  z.object({
    kind: z.literal("frame"),
    title: z.string(),
    slideOrder: z.number().int(),
    presenterNotes: z.string().nullable().optional(),
  }),
  z.object({
    kind: z.literal("annotation"),
    targetObjectId: z.string().nullable().optional(),
    note: z.string(),
    author: z.string().nullable().optional(),
    resolved: z.boolean(),
  }),
  z.object({
    kind: z.literal("media"),
    mediaKind: z.enum(["audio", "video"]),
    assetId: z.string(),
    fileName: z.string(),
    mimeType: z.string(),
    durationSeconds: z.number().nullable().optional(),
  }),
]);

export const canvasObjectSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  pageId: z.string().nullable().optional(),
  type: z.enum([
    "stroke",
    "shape",
    "text",
    "image",
    "pdf_page",
    "diagram_node",
    "connector",
    "chart",
    "math",
    "audio",
    "video",
    "annotation",
    "frame",
  ]),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  rotation: z.number(),
  zIndex: z.number().int(),
  visible: z.boolean(),
  locked: z.boolean(),
  groupId: z.string().nullable().optional(),
  style: objectStyleSchema,
  payload: objectPayloadSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
