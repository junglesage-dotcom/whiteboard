import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Circle, Layer, Line, Rect, Stage, Transformer } from "react-konva";
import type Konva from "konva";
import type { CanvasObject, ObjectStyle } from "@shared/types/document";
import { isDrawingTool, useToolStore } from "../state/useToolStore";
import { useWorkspaceStore } from "../state/useWorkspaceStore";
import { snapValue } from "../tools/mathUtils";
import { BackgroundGrid } from "./BackgroundGrid";
import { ObjectRenderer } from "./ObjectRenderer";

interface InfiniteCanvasProps {
  stageRef: React.RefObject<Konva.Stage>;
  onPointerCoordsChange?: (x: number, y: number) => void;
}

interface DraftStroke {
  points: number[];
  pressures: number[];
}

interface DraftBox {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export const InfiniteCanvas: React.FC<InfiniteCanvasProps> = ({
  stageRef,
  onPointerCoordsChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const [size, setSize] = useState({ width: 1000, height: 700 });
  const [spacePressed, setSpacePressed] = useState(false);

  const activeBoard = useWorkspaceStore((s) => s.activeBoard);
  const selectedIds = useWorkspaceStore((s) => s.selectedIds);
  const setSelectedIds = useWorkspaceStore((s) => s.setSelectedIds);
  const createObject = useWorkspaceStore((s) => s.createObject);
  const updateObjects = useWorkspaceStore((s) => s.updateObjects);
  const eraseAtPoint = useWorkspaceStore((s) => s.eraseAtPoint);
  const updateBoardSettings = useWorkspaceStore((s) => s.updateBoardSettings);

  const toolState = useToolStore();

  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  const [draftStroke, setDraftStroke] = useState<DraftStroke | null>(null);
  const [draftBox, setDraftBox] = useState<DraftBox | null>(null);
  const [laserPoints, setLaserPoints] = useState<number[]>([]);
  const [isErasing, setIsErasing] = useState(false);
  const [editingObject, setEditingObject] = useState<CanvasObject | null>(null);
  const [editingTextValue, setEditingTextValue] = useState("");

  // Sync viewport when switching boards
  useEffect(() => {
    if (activeBoard) {
      setStagePos({
        x: activeBoard.board.viewportX,
        y: activeBoard.board.viewportY,
      });
      setZoom(activeBoard.board.viewportZoom || 1);
    }
  }, [activeBoard?.board.id]);

  // Observe container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setSize({
          width: Math.max(200, Math.floor(entry.contentRect.width)),
          height: Math.max(200, Math.floor(entry.contentRect.height)),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Spacebar pan + Delete/Undo/Redo shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (e.code === "Space") {
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Attach Konva Transformer to selected nodes
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;

    const nodes: Konva.Node[] = [];
    for (const id of selectedIds) {
      const node = stage.findOne(`#obj-${id}`);
      if (node) nodes.push(node);
    }
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, activeBoard?.objects, stageRef]);

  // Fade laser trail
  useEffect(() => {
    if (laserPoints.length === 0) return;
    const timer = window.setTimeout(() => {
      setLaserPoints([]);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [laserPoints]);

  const toWorldPoint = useCallback(
    (clientX: number, clientY: number) => {
      return {
        x: (clientX - stagePos.x) / zoom,
        y: (clientY - stagePos.y) / zoom,
      };
    },
    [stagePos, zoom]
  );

  const defaultStyle = useCallback(
    (): ObjectStyle => ({
      strokeColor: toolState.strokeColor,
      fillColor: toolState.fillColor,
      strokeWidth: toolState.strokeWidth,
      opacity: toolState.opacity,
      lineStyle: toolState.lineStyle,
      fontSize: toolState.fontSize,
      fontFamily: "Inter, Segoe UI, sans-serif",
      fontWeight: "normal",
      fontStyle: "normal",
      textAlign: "left",
      textColor:
        activeBoard?.board.theme === "dark" && toolState.textColor === "#0f172a"
          ? "#f8fafc"
          : toolState.textColor,
      highlightColor: null,
    }),
    [toolState, activeBoard?.board.theme]
  );

  const visibleObjects = useMemo(() => {
    if (!activeBoard) return [];
    const pad = 400 / zoom;
    const vLeft = -stagePos.x / zoom - pad;
    const vTop = -stagePos.y / zoom - pad;
    const vRight = vLeft + size.width / zoom + pad * 2;
    const vBottom = vTop + size.height / zoom + pad * 2;

    return activeBoard.objects.filter((obj) => {
      if (!obj.visible) return false;
      if (obj.payload.kind === "connector") return true;
      const right = obj.x + Math.max(obj.width, 40);
      const bottom = obj.y + Math.max(obj.height, 40);
      return right >= vLeft && obj.x <= vRight && bottom >= vTop && obj.y <= vBottom;
    });
  }, [activeBoard, stagePos, zoom, size]);

  const nextZIndex = useMemo(() => {
    if (!activeBoard || activeBoard.objects.length === 0) return 1;
    return Math.max(...activeBoard.objects.map((o) => o.zIndex)) + 1;
  }, [activeBoard]);

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    if (e.evt.ctrlKey || !e.evt.shiftKey) {
      const scaleBy = 1.09;
      const oldScale = zoom;
      const mousePointTo = {
        x: (pointer.x - stagePos.x) / oldScale,
        y: (pointer.y - stagePos.y) / oldScale,
      };
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const newScale = Math.min(8, Math.max(0.15, direction > 0 ? oldScale * scaleBy : oldScale / scaleBy));
      const newPos = {
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      };
      setZoom(newScale);
      setStagePos(newPos);
      void updateBoardSettings({
        viewportX: newPos.x,
        viewportY: newPos.y,
        viewportZoom: newScale,
      });
    }
  };

  const isPanMode = toolState.activeTool === "pan" || spacePressed;

  const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (!activeBoard || activeBoard.board.locked) return;
    if (isPanMode) return;

    const stage = stageRef.current;
    const pos = stage?.getPointerPosition();
    if (!pos) return;
    const world = toWorldPoint(pos.x, pos.y);
    const snappedX = snapValue(world.x, toolState.snapToGrid, toolState.gridSize);
    const snappedY = snapValue(world.y, toolState.snapToGrid, toolState.gridSize);

    const clickedOnEmpty = e.target === stage;

    if (toolState.activeTool === "select") {
      if (clickedOnEmpty) {
        setSelectedIds([]);
        setDraftBox({
          startX: world.x,
          startY: world.y,
          endX: world.x,
          endY: world.y,
        });
      }
      return;
    }

    if (toolState.activeTool === "laser") {
      setLaserPoints([world.x, world.y]);
      return;
    }

    if (toolState.activeTool === "eraser") {
      setIsErasing(true);
      void eraseAtPoint(
        world.x,
        world.y,
        toolState.eraserRadius,
        toolState.partialStrokeErase
      );
      return;
    }

    if (isDrawingTool(toolState.activeTool)) {
      const pressure =
        "pressure" in e.evt && typeof (e.evt as PointerEvent).pressure === "number"
          ? (e.evt as PointerEvent).pressure
          : 0.5;
      setDraftStroke({
        points: [world.x, world.y],
        pressures: [pressure],
      });
      return;
    }

    if (
      toolState.activeTool === "shape" ||
      toolState.activeTool === "connector" ||
      toolState.activeTool === "frame"
    ) {
      setDraftBox({
        startX: snappedX,
        startY: snappedY,
        endX: snappedX,
        endY: snappedY,
      });
      return;
    }

    if (toolState.activeTool === "text") {
      void createObject(
        {
          boardId: activeBoard.board.id,
          type: "text",
          x: snappedX,
          y: snappedY,
          width: 240,
          height: 54,
          rotation: 0,
          zIndex: nextZIndex,
          visible: true,
          locked: false,
          style: defaultStyle(),
          payload: {
            kind: "text",
            content: "Double-click to edit text",
            listType: "none",
          },
        },
        "Insert text box"
      );
      toolState.setActiveTool("select");
      return;
    }

    if (toolState.activeTool === "annotation") {
      void createObject(
        {
          boardId: activeBoard.board.id,
          type: "annotation",
          x: snappedX,
          y: snappedY,
          width: 210,
          height: 120,
          rotation: 0,
          zIndex: nextZIndex,
          visible: true,
          locked: false,
          style: defaultStyle(),
          payload: {
            kind: "annotation",
            note: "Annotation note — double-click to edit",
            resolved: false,
          },
        },
        "Insert sticky annotation"
      );
      toolState.setActiveTool("select");
    }
  };

  const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const stage = stageRef.current;
    const pos = stage?.getPointerPosition();
    if (!pos) return;
    const world = toWorldPoint(pos.x, pos.y);
    onPointerCoordsChange?.(Math.round(world.x), Math.round(world.y));

    if (toolState.activeTool === "laser" && laserPoints.length > 0) {
      setLaserPoints((prev) => [...prev.slice(-40), world.x, world.y]);
      return;
    }

    if (isErasing && toolState.activeTool === "eraser") {
      void eraseAtPoint(
        world.x,
        world.y,
        toolState.eraserRadius,
        toolState.partialStrokeErase
      );
      return;
    }

    if (draftStroke) {
      if (toolState.activeTool === "line" || toolState.activeTool === "arrow") {
        setDraftStroke({
          points: [draftStroke.points[0], draftStroke.points[1], world.x, world.y],
          pressures: [0.5, 0.5],
        });
      } else {
        const lastX = draftStroke.points[draftStroke.points.length - 2];
        const lastY = draftStroke.points[draftStroke.points.length - 1];
        if (Math.hypot(world.x - lastX, world.y - lastY) >= 2.5) {
          const pressure =
            "pressure" in e.evt && typeof (e.evt as PointerEvent).pressure === "number"
              ? (e.evt as PointerEvent).pressure
              : 0.5;
          setDraftStroke({
            points: [...draftStroke.points, world.x, world.y],
            pressures: [...draftStroke.pressures, pressure],
          });
        }
      }
      return;
    }

    if (draftBox) {
      const snappedX =
        toolState.activeTool === "select"
          ? world.x
          : snapValue(world.x, toolState.snapToGrid, toolState.gridSize);
      const snappedY =
        toolState.activeTool === "select"
          ? world.y
          : snapValue(world.y, toolState.snapToGrid, toolState.gridSize);
      setDraftBox({ ...draftBox, endX: snappedX, endY: snappedY });
    }
  };

  const handleMouseUp = () => {
    if (isErasing) {
      setIsErasing(false);
    }

    if (draftStroke && activeBoard && isDrawingTool(toolState.activeTool)) {
      const pts = draftStroke.points;
      setDraftStroke(null);
      if (pts.length >= 4) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < pts.length; i += 2) {
          minX = Math.min(minX, pts[i]);
          minY = Math.min(minY, pts[i + 1]);
          maxX = Math.max(maxX, pts[i]);
          maxY = Math.max(maxY, pts[i + 1]);
        }
        const rel: number[] = [];
        for (let i = 0; i < pts.length; i += 2) {
          rel.push(pts[i] - minX, pts[i + 1] - minY);
        }
        void createObject(
          {
            boardId: activeBoard.board.id,
            type: "stroke",
            x: minX,
            y: minY,
            width: Math.max(1, maxX - minX),
            height: Math.max(1, maxY - minY),
            rotation: 0,
            zIndex: nextZIndex,
            visible: true,
            locked: false,
            style: defaultStyle(),
            payload: {
              kind: "stroke",
              tool: toolState.activeTool,
              points: rel,
              pressures: draftStroke.pressures,
              smoothing:
                toolState.activeTool === "line" || toolState.activeTool === "arrow"
                  ? 0
                  : 0.5,
            },
          },
          `Draw ${toolState.activeTool}`
        );
      }
      return;
    }

    if (draftBox && activeBoard) {
      const box = draftBox;
      setDraftBox(null);
      const x = Math.min(box.startX, box.endX);
      const y = Math.min(box.startY, box.endY);
      const width = Math.abs(box.endX - box.startX);
      const height = Math.abs(box.endY - box.startY);

      if (toolState.activeTool === "select") {
        if (width > 4 || height > 4) {
          const matched = activeBoard.objects
            .filter(
              (o) =>
                o.visible &&
                o.x + o.width >= x &&
                o.x <= x + width &&
                o.y + o.height >= y &&
                o.y <= y + height
            )
            .map((o) => o.id);
          setSelectedIds(matched);
        }
        return;
      }

      if (toolState.activeTool === "connector") {
        if (Math.hypot(box.endX - box.startX, box.endY - box.startY) >= 12) {
          void createObject(
            {
              boardId: activeBoard.board.id,
              type: "connector",
              x,
              y,
              width: Math.max(10, width),
              height: Math.max(10, height),
              rotation: 0,
              zIndex: nextZIndex,
              visible: true,
              locked: false,
              style: defaultStyle(),
              payload: {
                kind: "connector",
                fromPoint: { x: box.startX, y: box.startY },
                toPoint: { x: box.endX, y: box.endY },
                route: "orthogonal",
                arrowEnd: true,
              },
            },
            "Add connector"
          );
        }
        return;
      }

      const finalW = Math.max(40, width);
      const finalH =
        toolState.activeShapeKind === "square" || toolState.activeShapeKind === "circle"
          ? Math.max(40, width)
          : Math.max(40, height);

      if (toolState.activeTool === "frame") {
        const frameCount = activeBoard.objects.filter((o) => o.type === "frame").length;
        void createObject(
          {
            boardId: activeBoard.board.id,
            type: "frame",
            x,
            y,
            width: Math.max(320, width),
            height: Math.max(220, height),
            rotation: 0,
            zIndex: 0,
            visible: true,
            locked: false,
            style: defaultStyle(),
            payload: {
              kind: "frame",
              title: `Slide ${frameCount + 1}`,
              slideOrder: frameCount + 1,
              presenterNotes: "",
            },
          },
          "Add presentation frame"
        );
        toolState.setActiveTool("select");
        return;
      }

      if (toolState.activeTool === "shape") {
        void createObject(
          {
            boardId: activeBoard.board.id,
            type: "shape",
            x,
            y,
            width: finalW,
            height: finalH,
            rotation: 0,
            zIndex: nextZIndex,
            visible: true,
            locked: false,
            style: defaultStyle(),
            payload: {
              kind: "shape",
              shapeKind: toolState.activeShapeKind,
              cornerRadius: 8,
            },
          },
          `Add ${toolState.activeShapeKind}`
        );
      }
    }
  };

  const handleSelectObject = useCallback(
    (id: string, multi: boolean) => {
      if (toolState.activeTool !== "select") return;
      const obj = activeBoard?.objects.find((o) => o.id === id);
      const groupIds =
        obj?.groupId && activeBoard
          ? activeBoard.objects.filter((o) => o.groupId === obj.groupId).map((o) => o.id)
          : [id];

      if (multi) {
        setSelectedIds(
          selectedIds.includes(id)
            ? selectedIds.filter((s) => !groupIds.includes(s))
            : Array.from(new Set([...selectedIds, ...groupIds]))
        );
      } else {
        setSelectedIds(groupIds);
      }
    },
    [toolState.activeTool, activeBoard, selectedIds, setSelectedIds]
  );

  const handleObjectDragEnd = useCallback(
    (id: string, x: number, y: number) => {
      const snappedX = snapValue(x, toolState.snapToGrid, toolState.gridSize);
      const snappedY = snapValue(y, toolState.snapToGrid, toolState.gridSize);
      void updateObjects(
        [{ id, patch: { x: snappedX, y: snappedY } }],
        "Move object"
      );
    },
    [toolState.snapToGrid, toolState.gridSize, updateObjects]
  );

  const handleObjectTransformEnd = useCallback(
    (id: string, node: Konva.Node) => {
      const obj = activeBoard?.objects.find((o) => o.id === id);
      if (!obj) return;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      node.scaleX(1);
      node.scaleY(1);

      const newW = Math.max(10, obj.width * scaleX);
      const newH = Math.max(10, obj.height * scaleY);

      if (obj.payload.kind === "stroke") {
        const scaledPts = obj.payload.points.map((v, i) =>
          i % 2 === 0 ? v * scaleX : v * scaleY
        );
        void updateObjects(
          [
            {
              id,
              patch: {
                x: node.x(),
                y: node.y(),
                width: newW,
                height: newH,
                rotation: node.rotation(),
                payload: { ...obj.payload, points: scaledPts },
              },
            },
          ],
          "Transform stroke"
        );
      } else {
        void updateObjects(
          [
            {
              id,
              patch: {
                x: node.x(),
                y: node.y(),
                width: newW,
                height: newH,
                rotation: node.rotation(),
              },
            },
          ],
          "Resize / rotate object"
        );
      }
    },
    [activeBoard, updateObjects]
  );

  const handleOpenTextEditor = useCallback((obj: CanvasObject) => {
    setEditingObject(obj);
    if (obj.payload.kind === "text") {
      setEditingTextValue(obj.payload.content);
    } else if (obj.payload.kind === "shape") {
      setEditingTextValue(obj.payload.label ?? "");
    } else if (obj.payload.kind === "math") {
      setEditingTextValue(obj.payload.latex);
    } else if (obj.payload.kind === "diagram_node") {
      setEditingTextValue(obj.payload.title);
    } else if (obj.payload.kind === "frame") {
      setEditingTextValue(obj.payload.title);
    } else if (obj.payload.kind === "annotation") {
      setEditingTextValue(obj.payload.note);
    }
  }, []);

  const commitTextEdit = () => {
    if (!editingObject) return;
    const p = editingObject.payload;
    if (p.kind === "text") {
      void updateObjects(
        [{ id: editingObject.id, patch: { payload: { ...p, content: editingTextValue } } }],
        "Edit text"
      );
    } else if (p.kind === "shape") {
      void updateObjects(
        [{ id: editingObject.id, patch: { payload: { ...p, label: editingTextValue } } }],
        "Edit shape label"
      );
    } else if (p.kind === "math") {
      void updateObjects(
        [{ id: editingObject.id, patch: { payload: { ...p, latex: editingTextValue } } }],
        "Edit math formula"
      );
    } else if (p.kind === "diagram_node") {
      void updateObjects(
        [{ id: editingObject.id, patch: { payload: { ...p, title: editingTextValue } } }],
        "Edit diagram node"
      );
    } else if (p.kind === "frame") {
      void updateObjects(
        [{ id: editingObject.id, patch: { payload: { ...p, title: editingTextValue } } }],
        "Rename slide frame"
      );
    } else if (p.kind === "annotation") {
      void updateObjects(
        [{ id: editingObject.id, patch: { payload: { ...p, note: editingTextValue } } }],
        "Edit annotation"
      );
    }
    setEditingObject(null);
  };

  const cursorClass = isPanMode
    ? "cursor-grab active:cursor-grabbing"
    : toolState.activeTool === "select"
      ? "cursor-default"
      : "cursor-crosshair";

  return (
    <div ref={containerRef} className={`relative flex-1 h-full overflow-hidden ${cursorClass}`}>
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        x={stagePos.x}
        y={stagePos.y}
        scaleX={zoom}
        scaleY={zoom}
        draggable={isPanMode}
        onDragEnd={(e) => {
          if (e.target === stageRef.current) {
            const nx = e.target.x();
            const ny = e.target.y();
            setStagePos({ x: nx, y: ny });
            void updateBoardSettings({
              viewportX: nx,
              viewportY: ny,
              viewportZoom: zoom,
            });
          }
        }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleMouseDown}
        onTouchMove={handleMouseMove}
        onTouchEnd={handleMouseUp}
      >
        {/* Background Layer */}
        <Layer listening={false}>
          {activeBoard && (
            <BackgroundGrid
              background={activeBoard.board.background}
              theme={activeBoard.board.theme}
              stageX={stagePos.x}
              stageY={stagePos.y}
              zoom={zoom}
              width={size.width}
              height={size.height}
              gridSize={toolState.gridSize}
            />
          )}
        </Layer>

        {/* Committed Objects Layer */}
        <Layer>
          {visibleObjects.map((obj) => (
            <ObjectRenderer
              key={obj.id}
              obj={obj}
              isSelected={selectedIds.includes(obj.id)}
              draggable={toolState.activeTool === "select" && !activeBoard?.board.locked}
              onSelect={handleSelectObject}
              onDragEnd={handleObjectDragEnd}
              onTransformEnd={handleObjectTransformEnd}
              onDoubleClickText={handleOpenTextEditor}
            />
          ))}

          {/* Selection Transformer */}
          <Transformer
            ref={transformerRef}
            rotateEnabled
            keepRatio={false}
            borderStroke="#2563eb"
            anchorStroke="#2563eb"
            anchorFill="#ffffff"
            anchorSize={8}
          />
        </Layer>

        {/* Immediate Transient Feedback Layer */}
        <Layer listening={false}>
          {draftStroke && (
            <Line
              points={draftStroke.points}
              stroke={toolState.strokeColor}
              strokeWidth={
                toolState.activeTool === "highlighter"
                  ? toolState.strokeWidth * 2.5
                  : toolState.strokeWidth
              }
              opacity={
                toolState.activeTool === "highlighter"
                  ? 0.38
                  : toolState.opacity
              }
              lineCap="round"
              lineJoin="round"
              tension={0.35}
            />
          )}

          {draftBox && (
            <Rect
              x={Math.min(draftBox.startX, draftBox.endX)}
              y={Math.min(draftBox.startY, draftBox.endY)}
              width={Math.abs(draftBox.endX - draftBox.startX)}
              height={Math.abs(draftBox.endY - draftBox.startY)}
              stroke="#2563eb"
              strokeWidth={1.5 / zoom}
              dash={[6 / zoom, 4 / zoom]}
              fill={
                toolState.activeTool === "select"
                  ? "rgba(37, 99, 235, 0.08)"
                  : "transparent"
              }
            />
          )}

          {laserPoints.length >= 4 && (
            <>
              <Line
                points={laserPoints}
                stroke="#ef4444"
                strokeWidth={4 / zoom}
                opacity={0.75}
                lineCap="round"
                lineJoin="round"
                shadowColor="#ef4444"
                shadowBlur={12}
              />
              <Circle
                x={laserPoints[laserPoints.length - 2]}
                y={laserPoints[laserPoints.length - 1]}
                radius={6 / zoom}
                fill="#ef4444"
              />
            </>
          )}
        </Layer>
      </Stage>

      {/* Inline Text / Math / Label Editor Modal Overlay */}
      {editingObject && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/30 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
              Edit {editingObject.type.replace("_", " ")}
            </h3>
            <textarea
              autoFocus
              rows={4}
              value={editingTextValue}
              onChange={(e) => setEditingTextValue(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingObject(null)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={commitTextEdit}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                Apply Change
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Minimap Overview */}
      {toolState.showMinimap && activeBoard && (
        <div className="pointer-events-none absolute bottom-4 right-4 z-10 h-28 w-44 overflow-hidden rounded-lg border border-slate-300/80 bg-white/85 p-1.5 shadow-md backdrop-blur dark:border-slate-700 dark:bg-slate-900/85">
          <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
            <span>Minimap</span>
            <span>{Math.round(zoom * 100)}%</span>
          </div>
          <svg viewBox="-1200 -800 3200 2200" className="h-20 w-full">
            {activeBoard.objects.map((o) => (
              <rect
                key={`mini-${o.id}`}
                x={o.x}
                y={o.y}
                width={Math.max(24, o.width)}
                height={Math.max(24, o.height)}
                fill={o.style.strokeColor}
                opacity={0.55}
                rx={6}
              />
            ))}
            <rect
              x={-stagePos.x / zoom}
              y={-stagePos.y / zoom}
              width={size.width / zoom}
              height={size.height / zoom}
              fill="none"
              stroke="#2563eb"
              strokeWidth={24}
            />
          </svg>
        </div>
      )}
    </div>
  );
};
