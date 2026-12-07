import { describe, expect, it } from "vitest";
import { isDrawingTool, useToolStore } from "../../frontend/src/state/useToolStore";

describe("Tool Store & Drawing Tool Classification", () => {
  it("switches active tool and shape variant cleanly", () => {
    const store = useToolStore.getState();
    store.setActiveTool("highlighter");
    expect(useToolStore.getState().activeTool).toBe("highlighter");
    expect(isDrawingTool("highlighter")).toBe(true);
    expect(isDrawingTool("select")).toBe(false);

    store.setActiveShapeKind("flowchart_decision");
    expect(useToolStore.getState().activeShapeKind).toBe("flowchart_decision");
    expect(useToolStore.getState().activeTool).toBe("shape");
  });
});
