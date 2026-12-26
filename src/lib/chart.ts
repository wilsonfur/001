export interface ChartPoint {
  x: number;
  y: number;
  label: string;
  series: "size" | "target" | "reference" | "pin";
  emphasis?: boolean;
}

export function renderScatter(points: ChartPoint[]): string {
  const width = 640;
  const height = 420;
  const pad = { l: 52, r: 18, t: 18, b: 46 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs) - 18;
  const maxX = Math.max(...xs) + 18;
  const minY = Math.min(...ys) - 18;
  const maxY = Math.max(...ys) + 18;
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;

  const sx = (x: number) => pad.l + ((x - minX) / (maxX - minX || 1)) * innerW;
  const sy = (y: number) => pad.t + (1 - (y - minY) / (maxY - minY || 1)) * innerH;

  const xTicks = ticks(minX, maxX, 5);
  const yTicks = ticks(minY, maxY, 5);

  const grid = [
    ...xTicks.map(
      (t) =>
        `<line x1="${sx(t)}" y1="${pad.t}" x2="${sx(t)}" y2="${height - pad.b}" class="chart-grid" />
         <text x="${sx(t)}" y="${height - 18}" class="chart-tick" text-anchor="middle">${Math.round(t)}</text>`,
    ),
    ...yTicks.map(
      (t) =>
        `<line x1="${pad.l}" y1="${sy(t)}" x2="${width - pad.r}" y2="${sy(t)}" class="chart-grid" />
         <text x="${pad.l - 8}" y="${sy(t) + 4}" class="chart-tick" text-anchor="end">${Math.round(t)}</text>`,
    ),
  ].join("");

  const marks = points
    .map((p) => {
      const cx = sx(p.x);
      const cy = sy(p.y);
      if (p.series === "target") {
        return `<g class="pt-target">
          <circle cx="${cx}" cy="${cy}" r="8" />
          <path d="M${cx - 12} ${cy} H${cx + 12} M${cx} ${cy - 12} V${cy + 12}" />
          <text x="${cx}" y="${cy - 16}" text-anchor="middle">${escapeXml(p.label)}</text>
        </g>`;
      }
      if (p.series === "reference") {
        return `<g class="pt-ref">
          <rect x="${cx - 6}" y="${cy - 6}" width="12" height="12" rx="2" />
          <text x="${cx}" y="${cy + 22}" text-anchor="middle">${escapeXml(p.label)}</text>
        </g>`;
      }
      if (p.series === "pin") {
        return `<g class="pt-pin">
          <polygon points="${cx},${cy - 8} ${cx + 8},${cy} ${cx},${cy + 8} ${cx - 8},${cy}" />
          <text x="${cx + 12}" y="${cy + 4}">${escapeXml(p.label)}</text>
        </g>`;
      }
      const labelY = p.emphasis ? cy + 18 : cy - 10;
      return `<g class="pt-size${p.emphasis ? " is-best" : ""}">
        <circle cx="${cx}" cy="${cy}" r="${p.emphasis ? 7 : 5}" />
        <text x="${cx + 9}" y="${labelY}">${escapeXml(p.label)}</text>
      </g>`;
    })
    .join("");

  return `<svg class="scatter" viewBox="0 0 ${width} ${height}" role="img" aria-label="把手中心落點分布圖，橫軸 HX、縱軸 HY">
    <rect x="0" y="0" width="${width}" height="${height}" class="chart-bg" rx="16" />
    ${grid}
    <text x="${width / 2}" y="${height - 4}" class="chart-axis" text-anchor="middle">把手前伸 HX（mm）</text>
    <text x="16" y="${height / 2}" class="chart-axis" text-anchor="middle" transform="rotate(-90 16 ${height / 2})">把手高度 HY（mm）</text>
    ${marks}
  </svg>`;
}

function ticks(min: number, max: number, count: number): number[] {
  const span = max - min || 1;
  const step = span / count;
  return Array.from({ length: count + 1 }, (_, i) => min + step * i);
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
