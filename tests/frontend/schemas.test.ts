import { describe, expect, it } from "vitest";
import { canvasObjectSchema } from "@shared/schemas/document";
import { snapValue } from "../../frontend/src/tools/mathUtils";

describe("AIDW shared schemas & frontend utilities", () => {
  it("validates a canvas shape object against Zod schema", () => {
    const parsed = canvasObjectSchema.safeParse({
      id: "obj-1",
      boardId: "board-1",
      pageId: null,
      type: "shape",
      x: 100,
      y: 200,
      width: 180,
      height: 120,
      rotation: 0,
      zIndex: 1,
      visible: true,
      locked: false,
      groupId: null,
      style: {
        strokeColor: "#1e293b",
        fillColor: "#eff6ff",
        strokeWidth: 2,
        opacity: 1,
        lineStyle: "solid",
        fontSize: 16,
        fontFamily: "Inter",
        fontWeight: "normal",
        fontStyle: "normal",
        textAlign: "center",
        textColor: "#0f172a",
      },
      payload: {
        kind: "shape",
        shapeKind: "rectangle",
        label: "Process Step",
        cornerRadius: 8,
      },
      createdAt: "2026-12-07T10:00:00Z",
      updatedAt: "2026-12-07T10:00:00Z",
    });

    expect(parsed.success).toBe(true);
  });

  it("snaps coordinates cleanly when snapToGrid is enabled", () => {
    expect(snapValue(26, true, 24)).toBe(24);
    expect(snapValue(38, true, 24)).toBe(48);
    expect(snapValue(26, false, 24)).toBe(26);
  });
});
