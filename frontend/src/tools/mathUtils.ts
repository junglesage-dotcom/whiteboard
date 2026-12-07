import katex from "katex";

export function renderLatexToHtml(latex: string, displayMode = true): string {
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return `<span class="font-mono text-red-500">${latex}</span>`;
  }
}

export function snapValue(value: number, enabled: boolean, gridSize: number): number {
  if (!enabled || gridSize <= 0) return value;
  return Math.round(value / gridSize) * gridSize;
}
