import type { BikeModel } from "../data/catalog";

export interface FitSession {
  presetId: string;
  hx: string;
  hy: string;
  sh: string;
  sb: string;
  koubi: string;
  saddleChoice: string;
  saddleCustom: string;
  crank: string;
  barReach: string;
  barWidth: string;
  riderNotes: string;
  discomfort: string;
  modelId: string;
  stem: string;
  angle: string;
  spacers: string;
  integratedOffset: boolean;
  clientName: string;
}

export interface PinnedSetup {
  id: string;
  label: string;
  modelId: string;
  modelName: string;
  size: string;
  stack: number;
  reach: number;
  hta: number;
  sta: number;
  clampHalf: number;
  maxSpacers: number;
  stem: number;
  angle: number;
  spacers: number;
  integratedOffset: boolean;
  barReach: number;
}

export interface FittingRecord {
  id: string;
  clientName: string;
  date: string;
  notes: string;
  discomfort: string;
  session: FitSession;
  modelId: string;
  modelName: string;
  size: string;
  summary: string;
}

const KEYS = {
  session: "sizing.session.v1",
  frames: "sizing.customFrames.v1",
  records: "sizing.records.v1",
  pins: "sizing.pins.v1",
  theme: "sizing.theme.v1",
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadSession(): FitSession | null {
  return readJson<FitSession | null>(KEYS.session, null);
}

export function saveSession(session: FitSession): void {
  writeJson(KEYS.session, session);
}

export function loadCustomFrames(): BikeModel[] {
  const frames = readJson<BikeModel[]>(KEYS.frames, []);
  return Array.isArray(frames) ? frames.filter((f) => f && f.id && Array.isArray(f.sizes)) : [];
}

export function saveCustomFrames(frames: BikeModel[]): void {
  writeJson(KEYS.frames, frames);
}

export function loadRecords(): FittingRecord[] {
  const records = readJson<FittingRecord[]>(KEYS.records, []);
  return Array.isArray(records) ? records : [];
}

export function saveRecords(records: FittingRecord[]): void {
  writeJson(KEYS.records, records);
}

export function loadPins(): PinnedSetup[] {
  const pins = readJson<PinnedSetup[]>(KEYS.pins, []);
  return Array.isArray(pins) ? pins.slice(0, 3) : [];
}

export function savePins(pins: PinnedSetup[]): void {
  writeJson(KEYS.pins, pins.slice(0, 3));
}

export type ThemePref = "system" | "light" | "dark";

export function loadTheme(): ThemePref {
  const value = localStorage.getItem(KEYS.theme);
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function saveTheme(theme: ThemePref): void {
  localStorage.setItem(KEYS.theme, theme);
}

export function exportCustomFrames(frames: BikeModel[]): string {
  return JSON.stringify(
    {
      app: "SIZING",
      version: 1,
      exportedAt: new Date().toISOString(),
      frames,
    },
    null,
    2,
  );
}

export function parseImportedFrames(raw: string): BikeModel[] {
  const parsed = JSON.parse(raw) as unknown;
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { frames?: unknown }).frames)
      ? ((parsed as { frames: unknown[] }).frames)
      : null;
  if (!list) throw new Error("JSON 格式不正確，找不到車架清單。");

  return list.map((item, index) => {
    if (!item || typeof item !== "object") {
      throw new Error(`第 ${index + 1} 筆車架資料無效。`);
    }
    const frame = item as Partial<BikeModel>;
    if (!frame.name || !Array.isArray(frame.sizes) || frame.sizes.length === 0) {
      throw new Error(`第 ${index + 1} 筆車架缺少名稱或尺寸。`);
    }
    const sizes = frame.sizes.map((size, sizeIndex) => {
      if (
        !size ||
        typeof size.size !== "string" ||
        !Number.isFinite(size.stack) ||
        !Number.isFinite(size.reach) ||
        !Number.isFinite(size.hta) ||
        !Number.isFinite(size.sta)
      ) {
        throw new Error(`${frame.name} 的第 ${sizeIndex + 1} 個尺寸資料不完整。`);
      }
      return {
        size: size.size,
        stack: Number(size.stack),
        reach: Number(size.reach),
        hta: Number(size.hta),
        sta: Number(size.sta),
      };
    });
    return {
      id: typeof frame.id === "string" && frame.id.startsWith("custom-")
        ? frame.id
        : `custom-${crypto.randomUUID()}`,
      name: String(frame.name),
      defaultStem: Number(frame.defaultStem) || 90,
      defaultAngle: Number.isFinite(Number(frame.defaultAngle)) ? Number(frame.defaultAngle) : -6,
      defaultSpacers: Number(frame.defaultSpacers) || 30,
      maxSpacers: Number(frame.maxSpacers) || 40,
      clampHalf: Number(frame.clampHalf) || 20,
      barReach: Number(frame.barReach) || 75,
      note: typeof frame.note === "string" ? frame.note : "自訂車架幾何。",
      sizes,
      custom: true,
    };
  });
}
