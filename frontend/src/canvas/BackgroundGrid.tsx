import React from "react";
import { Circle, Line, Rect } from "react-konva";
import type { BoardBackground, CanvasTheme } from "@shared/types/document";

interface BackgroundGridProps {
  background: BoardBackground;
  theme: CanvasTheme;
  stageX: number;
  stageY: number;
  zoom: number;
  width: number;
  height: number;
  gridSize?: number;
}

export const BackgroundGrid: React.FC<BackgroundGridProps> = React.memo(
  ({ background, theme, stageX, stageY, zoom, width, height, gridSize = 24 }) => {
    const bgFill = theme === "dark" ? "#0f172a" : "#ffffff";
    const lineColor =
      theme === "dark" ? "rgba(148, 163, 184, 0.16)" : "rgba(100, 116, 139, 0.16)";
    const dotColor =
      theme === "dark" ? "rgba(148, 163, 184, 0.35)" : "rgba(100, 116, 139, 0.35)";

    const worldLeft = -stageX / zoom;
    const worldTop = -stageY / zoom;
    const worldRight = worldLeft + width / zoom;
    const worldBottom = worldTop + height / zoom;

    const effectiveStep = zoom < 0.35 ? gridSize * 4 : zoom < 0.7 ? gridSize * 2 : gridSize;
    const startX = Math.floor(worldLeft / effectiveStep) * effectiveStep;
    const endX = Math.ceil(worldRight / effectiveStep) * effectiveStep;
    const startY = Math.floor(worldTop / effectiveStep) * effectiveStep;
    const endY = Math.ceil(worldBottom / effectiveStep) * effectiveStep;

    const elements: React.ReactNode[] = [
      <Rect
        key="canvas-bg-fill"
        x={worldLeft - 500}
        y={worldTop - 500}
        width={width / zoom + 1000}
        height={height / zoom + 1000}
        fill={bgFill}
        listening={false}
      />,
    ];

    if (background === "grid") {
      for (let x = startX; x <= endX; x += effectiveStep) {
        elements.push(
          <Line
            key={`gx-${x}`}
            points={[x, worldTop, x, worldBottom]}
            stroke={lineColor}
            strokeWidth={1 / zoom}
            listening={false}
          />
        );
      }
      for (let y = startY; y <= endY; y += effectiveStep) {
        elements.push(
          <Line
            key={`gy-${y}`}
            points={[worldLeft, y, worldRight, y]}
            stroke={lineColor}
            strokeWidth={1 / zoom}
            listening={false}
          />
        );
      }
    } else if (background === "ruled") {
      const ruleStep = effectiveStep * 1.5;
      const rStartY = Math.floor(worldTop / ruleStep) * ruleStep;
      for (let y = rStartY; y <= endY; y += ruleStep) {
        elements.push(
          <Line
            key={`ry-${y}`}
            points={[worldLeft, y, worldRight, y]}
            stroke={lineColor}
            strokeWidth={1 / zoom}
            listening={false}
          />
        );
      }
    } else if (background === "dotted") {
      // Cap dot count when zoomed far out
      const cols = Math.ceil((endX - startX) / effectiveStep);
      const rows = Math.ceil((endY - startY) / effectiveStep);
      if (cols * rows <= 4500) {
        for (let x = startX; x <= endX; x += effectiveStep) {
          for (let y = startY; y <= endY; y += effectiveStep) {
            elements.push(
              <Circle
                key={`d-${x}-${y}`}
                x={x}
                y={y}
                radius={1.4 / zoom}
                fill={dotColor}
                listening={false}
              />
            );
          }
        }
      }
    }

    return <>{elements}</>;
  }
);
