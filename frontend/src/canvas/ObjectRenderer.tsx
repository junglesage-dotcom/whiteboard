import React, { useEffect, useState } from "react";
import {
  Arrow,
  Ellipse,
  Group,
  Image as KonvaImage,
  Line,
  Rect,
  RegularPolygon,
  Text,
} from "react-konva";
import type Konva from "konva";
import type { CanvasObject } from "@shared/types/document";
import { useWorkspaceStore } from "../state/useWorkspaceStore";

interface ObjectRendererProps {
  obj: CanvasObject;
  isSelected: boolean;
  draggable: boolean;
  onSelect: (id: string, multi: boolean) => void;
  onDragEnd: (id: string, x: number, y: number) => void;
  onTransformEnd: (
    id: string,
    node: Konva.Node
  ) => void;
  onDoubleClickText: (obj: CanvasObject) => void;
}

function getDash(lineStyle: CanvasObject["style"]["lineStyle"], width: number): number[] | undefined {
  if (lineStyle === "dashed") return [width * 4, width * 2.5];
  if (lineStyle === "dotted") return [width, width * 2];
  return undefined;
}

const LoadedKonvaImage: React.FC<{
  dataUrl?: string | null;
  width: number;
  height: number;
  opacity: number;
  fallbackLabel: string;
}> = ({ dataUrl, width, height, opacity, fallbackLabel }) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!dataUrl) {
      setImg(null);
      return;
    }
    const image = new window.Image();
    image.onload = () => setImg(image);
    image.src = dataUrl;
  }, [dataUrl]);

  if (!img) {
    return (
      <Group>
        <Rect
          width={width}
          height={height}
          fill="#f1f5f9"
          stroke="#94a3b8"
          strokeWidth={1.5}
          dash={[6, 4]}
          cornerRadius={6}
        />
        <Text
          text={fallbackLabel}
          width={width}
          height={height}
          align="center"
          verticalAlign="middle"
          fontSize={14}
          fill="#475569"
        />
      </Group>
    );
  }

  return <KonvaImage image={img} width={width} height={height} opacity={opacity} />;
};

export const ObjectRenderer: React.FC<ObjectRendererProps> = React.memo(
  ({
    obj,
    draggable,
    onSelect,
    onDragEnd,
    onTransformEnd,
    onDoubleClickText,
  }) => {
    const assetCache = useWorkspaceStore((s) => s.assetCache);
    const dash = getDash(obj.style.lineStyle, obj.style.strokeWidth);
    const fill = obj.style.fillColor === "transparent" ? undefined : obj.style.fillColor;

    const commonProps = {
      id: `obj-${obj.id}`,
      name: `obj-${obj.id}`,
      x: obj.x,
      y: obj.y,
      rotation: obj.rotation,
      opacity: obj.style.opacity,
      draggable: draggable && !obj.locked,
      onClick: (e: Konva.KonvaEventObject<MouseEvent>) => {
        e.cancelBubble = true;
        onSelect(obj.id, e.evt.shiftKey || e.evt.ctrlKey);
      },
      onTap: (e: Konva.KonvaEventObject<TouchEvent>) => {
        e.cancelBubble = true;
        onSelect(obj.id, false);
      },
      onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => {
        onDragEnd(obj.id, e.target.x(), e.target.y());
      },
      onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
        onTransformEnd(obj.id, e.target);
      },
    };

    const { payload } = obj;

    if (payload.kind === "stroke") {
      const isHighlighter = payload.tool === "highlighter";
      const isArrow = payload.tool === "arrow";
      const effectiveOpacity = isHighlighter ? Math.min(obj.style.opacity, 0.38) : obj.style.opacity;
      const effectiveWidth =
        payload.tool === "brush"
          ? obj.style.strokeWidth * 1.6
          : payload.tool === "marker" || isHighlighter
            ? obj.style.strokeWidth * 2.5
            : obj.style.strokeWidth;

      if (isArrow) {
        return (
          <Arrow
            {...commonProps}
            opacity={effectiveOpacity}
            points={payload.points}
            stroke={obj.style.strokeColor}
            fill={obj.style.strokeColor}
            strokeWidth={effectiveWidth}
            pointerLength={12}
            pointerWidth={10}
            lineCap="round"
            lineJoin="round"
            hitStrokeWidth={Math.max(14, effectiveWidth + 8)}
          />
        );
      }

      return (
        <Line
          {...commonProps}
          opacity={effectiveOpacity}
          points={payload.points}
          stroke={obj.style.strokeColor}
          strokeWidth={effectiveWidth}
          dash={dash}
          tension={payload.tool === "line" ? 0 : 0.35}
          lineCap="round"
          lineJoin="round"
          hitStrokeWidth={Math.max(14, effectiveWidth + 8)}
        />
      );
    }

    if (payload.kind === "shape") {
      const { shapeKind, label, cornerRadius, sides } = payload;
      return (
        <Group
          {...commonProps}
          width={obj.width}
          height={obj.height}
          onDblClick={() => onDoubleClickText(obj)}
        >
          {(shapeKind === "rectangle" ||
            shapeKind === "square" ||
            shapeKind === "flowchart_process" ||
            shapeKind === "flowchart_terminator" ||
            shapeKind === "callout") && (
            <Rect
              width={obj.width}
              height={obj.height}
              fill={fill}
              stroke={obj.style.strokeColor}
              strokeWidth={obj.style.strokeWidth}
              dash={dash}
              cornerRadius={
                shapeKind === "flowchart_terminator"
                  ? obj.height / 2
                  : (cornerRadius ?? 8)
              }
            />
          )}
          {(shapeKind === "circle" || shapeKind === "ellipse") && (
            <Ellipse
              x={obj.width / 2}
              y={obj.height / 2}
              radiusX={obj.width / 2}
              radiusY={obj.height / 2}
              fill={fill}
              stroke={obj.style.strokeColor}
              strokeWidth={obj.style.strokeWidth}
              dash={dash}
            />
          )}
          {shapeKind === "triangle" && (
            <Line
              points={[obj.width / 2, 0, obj.width, obj.height, 0, obj.height]}
              closed
              fill={fill}
              stroke={obj.style.strokeColor}
              strokeWidth={obj.style.strokeWidth}
              dash={dash}
            />
          )}
          {(shapeKind === "diamond" || shapeKind === "flowchart_decision") && (
            <Line
              points={[
                obj.width / 2,
                0,
                obj.width,
                obj.height / 2,
                obj.width / 2,
                obj.height,
                0,
                obj.height / 2,
              ]}
              closed
              fill={fill}
              stroke={obj.style.strokeColor}
              strokeWidth={obj.style.strokeWidth}
              dash={dash}
            />
          )}
          {shapeKind === "polygon" && (
            <RegularPolygon
              x={obj.width / 2}
              y={obj.height / 2}
              sides={sides ?? 6}
              radius={Math.min(obj.width, obj.height) / 2}
              fill={fill}
              stroke={obj.style.strokeColor}
              strokeWidth={obj.style.strokeWidth}
              dash={dash}
            />
          )}
          {shapeKind === "line" && (
            <Line
              points={[0, obj.height / 2, obj.width, obj.height / 2]}
              stroke={obj.style.strokeColor}
              strokeWidth={obj.style.strokeWidth}
              dash={dash}
            />
          )}
          {shapeKind === "arrow" && (
            <Arrow
              points={[0, obj.height / 2, obj.width, obj.height / 2]}
              stroke={obj.style.strokeColor}
              fill={obj.style.strokeColor}
              strokeWidth={obj.style.strokeWidth}
              pointerLength={12}
              pointerWidth={10}
            />
          )}
          {label ? (
            <Text
              text={label}
              width={obj.width}
              height={obj.height}
              padding={8}
              align="center"
              verticalAlign="middle"
              fontSize={obj.style.fontSize}
              fontFamily={obj.style.fontFamily}
              fontStyle={`${obj.style.fontWeight} ${obj.style.fontStyle}`}
              fill={obj.style.textColor}
            />
          ) : null}
        </Group>
      );
    }

    if (payload.kind === "text") {
      return (
        <Group
          {...commonProps}
          width={obj.width}
          height={obj.height}
          onDblClick={() => onDoubleClickText(obj)}
        >
          {fill || obj.style.highlightColor ? (
            <Rect
              width={obj.width}
              height={obj.height}
              fill={obj.style.highlightColor ?? fill}
              stroke={obj.style.strokeColor !== "transparent" ? obj.style.strokeColor : undefined}
              strokeWidth={0.75}
              cornerRadius={6}
            />
          ) : null}
          <Text
            text={payload.content}
            width={obj.width}
            height={obj.height}
            padding={8}
            fontSize={obj.style.fontSize}
            fontFamily={obj.style.fontFamily}
            fontStyle={`${obj.style.fontWeight === "bold" ? "bold" : ""} ${obj.style.fontStyle === "italic" ? "italic" : ""}`.trim() || "normal"}
            textDecoration={payload.underline ? "underline" : undefined}
            align={obj.style.textAlign}
            fill={obj.style.textColor}
          />
        </Group>
      );
    }

    if (payload.kind === "diagram_node") {
      return (
        <Group
          {...commonProps}
          width={obj.width}
          height={obj.height}
          onDblClick={() => onDoubleClickText(obj)}
        >
          <Rect
            width={obj.width}
            height={obj.height}
            fill={fill ?? "#f8fafc"}
            stroke={obj.style.strokeColor}
            strokeWidth={obj.style.strokeWidth}
            cornerRadius={12}
            shadowColor="rgba(15, 23, 42, 0.1)"
            shadowBlur={8}
            shadowOffsetY={2}
          />
          <Text
            text={payload.title}
            x={10}
            y={10}
            width={obj.width - 20}
            fontSize={16}
            fontStyle="bold"
            fill={obj.style.textColor}
            align="center"
          />
          {payload.subtitle ? (
            <Text
              text={payload.subtitle}
              x={10}
              y={36}
              width={obj.width - 20}
              fontSize={12}
              fill="#64748b"
              align="center"
            />
          ) : null}
        </Group>
      );
    }

    if (payload.kind === "connector") {
      const pts =
        payload.route === "orthogonal"
          ? [
              payload.fromPoint.x,
              payload.fromPoint.y,
              (payload.fromPoint.x + payload.toPoint.x) / 2,
              payload.fromPoint.y,
              (payload.fromPoint.x + payload.toPoint.x) / 2,
              payload.toPoint.y,
              payload.toPoint.x,
              payload.toPoint.y,
            ]
          : [payload.fromPoint.x, payload.fromPoint.y, payload.toPoint.x, payload.toPoint.y];

      return (
        <Group {...commonProps} x={0} y={0} draggable={false}>
          <Arrow
            points={pts}
            stroke={obj.style.strokeColor}
            fill={obj.style.strokeColor}
            strokeWidth={obj.style.strokeWidth}
            dash={dash}
            pointerLength={payload.arrowEnd === false ? 0 : 12}
            pointerWidth={payload.arrowEnd === false ? 0 : 10}
            hitStrokeWidth={16}
          />
        </Group>
      );
    }

    if (payload.kind === "image") {
      const cached = assetCache[payload.assetId];
      return (
        <Group {...commonProps} width={obj.width} height={obj.height}>
          <LoadedKonvaImage
            dataUrl={cached?.dataUrl}
            width={obj.width}
            height={obj.height}
            opacity={obj.style.opacity}
            fallbackLabel="Loading Image..."
          />
        </Group>
      );
    }

    if (payload.kind === "pdf_page") {
      const cached = assetCache[payload.assetId];
      return (
        <Group {...commonProps} width={obj.width} height={obj.height}>
          <Rect
            width={obj.width}
            height={obj.height}
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth={1.5}
            cornerRadius={4}
            shadowColor="rgba(15,23,42,0.12)"
            shadowBlur={10}
          />
          <LoadedKonvaImage
            dataUrl={cached?.dataUrl}
            width={obj.width}
            height={obj.height}
            opacity={1}
            fallbackLabel={`PDF: ${payload.fileName}\nPage ${payload.pageNumber} / ${payload.totalPages}`}
          />
        </Group>
      );
    }

    if (payload.kind === "math") {
      return (
        <Group
          {...commonProps}
          width={obj.width}
          height={obj.height}
          onDblClick={() => onDoubleClickText(obj)}
        >
          <Rect
            width={obj.width}
            height={obj.height}
            fill={fill ?? "#eff6ff"}
            stroke={obj.style.strokeColor}
            strokeWidth={1.5}
            cornerRadius={10}
          />
          <Text
            text={`∑  ${payload.latex}`}
            x={12}
            y={12}
            width={obj.width - 24}
            height={obj.height - 24}
            fontSize={18}
            fontFamily="Cambria Math, Consolas, monospace"
            fill={obj.style.textColor}
            verticalAlign="middle"
            align="center"
          />
        </Group>
      );
    }

    if (payload.kind === "chart") {
      const firstSeries = payload.series[0];
      const maxVal = Math.max(1, ...(firstSeries?.values ?? [1]));
      const barCount = Math.max(1, payload.labels.length);
      const plotW = obj.width - 48;
      const plotH = obj.height - 64;
      const barW = Math.max(12, plotW / barCount - 8);

      return (
        <Group {...commonProps} width={obj.width} height={obj.height}>
          <Rect
            width={obj.width}
            height={obj.height}
            fill={fill ?? "#ffffff"}
            stroke={obj.style.strokeColor}
            strokeWidth={1.5}
            cornerRadius={10}
          />
          <Text
            text={payload.title}
            x={14}
            y={10}
            width={obj.width - 28}
            fontSize={15}
            fontStyle="bold"
            fill={obj.style.textColor}
          />
          {/* Axes */}
          <Line
            points={[28, 38, 28, 38 + plotH, 28 + plotW, 38 + plotH]}
            stroke="#94a3b8"
            strokeWidth={1.5}
          />
          {payload.labels.map((lbl, idx) => {
            const val = firstSeries?.values[idx] ?? 0;
            const h = Math.max(4, (val / maxVal) * (plotH - 12));
            const bx = 36 + idx * (plotW / barCount);
            const by = 38 + plotH - h;
            return (
              <Group key={`${lbl}-${idx}`}>
                <Rect
                  x={bx}
                  y={by}
                  width={barW}
                  height={h}
                  fill={firstSeries?.color ?? "#2563eb"}
                  cornerRadius={[4, 4, 0, 0]}
                />
                <Text
                  text={lbl}
                  x={bx - 4}
                  y={42 + plotH}
                  width={barW + 8}
                  fontSize={10}
                  align="center"
                  fill="#64748b"
                />
              </Group>
            );
          })}
        </Group>
      );
    }

    if (payload.kind === "frame") {
      return (
        <Group
          {...commonProps}
          width={obj.width}
          height={obj.height}
          onDblClick={() => onDoubleClickText(obj)}
        >
          <Rect
            width={obj.width}
            height={obj.height}
            fill={fill === undefined ? "rgba(255,255,255,0.4)" : fill}
            stroke={obj.style.strokeColor}
            strokeWidth={2}
            dash={[10, 6]}
            cornerRadius={8}
          />
          <Rect
            x={0}
            y={-28}
            width={Math.min(280, obj.width)}
            height={24}
            fill={obj.style.strokeColor}
            cornerRadius={[6, 6, 0, 0]}
          />
          <Text
            text={`Slide ${payload.slideOrder}: ${payload.title}`}
            x={8}
            y={-24}
            width={Math.min(264, obj.width - 16)}
            fontSize={12}
            fontStyle="bold"
            fill="#ffffff"
          />
        </Group>
      );
    }

    if (payload.kind === "annotation") {
      return (
        <Group
          {...commonProps}
          width={obj.width}
          height={obj.height}
          onDblClick={() => onDoubleClickText(obj)}
        >
          <Rect
            width={obj.width}
            height={obj.height}
            fill="#fef08a"
            stroke="#eab308"
            strokeWidth={1.5}
            cornerRadius={6}
            shadowColor="rgba(0,0,0,0.12)"
            shadowBlur={6}
          />
          <Text
            text={payload.note}
            x={10}
            y={10}
            width={obj.width - 20}
            height={obj.height - 20}
            fontSize={13}
            fill="#422006"
          />
        </Group>
      );
    }

    return (
      <Group {...commonProps} width={obj.width} height={obj.height}>
        <Rect
          width={obj.width}
          height={obj.height}
          fill="#f8fafc"
          stroke="#64748b"
          cornerRadius={8}
        />
        <Text
          text={obj.type.toUpperCase()}
          width={obj.width}
          height={obj.height}
          align="center"
          verticalAlign="middle"
          fontSize={12}
          fill="#475569"
        />
      </Group>
    );
  }
);
