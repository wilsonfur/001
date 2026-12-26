import type { BikeModel, SizeGeo } from "../data/catalog";

export type Tone = "success" | "warning" | "danger";

export interface FitInputs {
  targetHX: number;
  targetHY: number;
  saddleHeight: number;
  targetSB: number;
  baseKoubi: number | null;
  saddleNose: number;
}

export interface CockpitSetup {
  stemLen: number;
  stemAngle: number;
  spacers: number;
  integratedOffset: boolean;
}

export interface CalcRow {
  size: string;
  stack: number;
  reach: number;
  hta: number;
  sta: number;
  actualHX: number;
  actualHY: number;
  dX: number;
  dY: number;
  dist: number;
  reqStem: number;
  reqSpacers: number;
  naturalSB: number;
  sbDiff: number;
  estKoubi: number | null;
  fitLabel: string;
  fitTone: Tone;
  feasible: boolean;
  seatpostAdvice: string;
}

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function numOr(str: string, fallback: number): number {
  const n = Number(str);
  return Number.isFinite(n) && str.trim() !== "" ? n : fallback;
}

export function fmtSigned(n: number): string {
  const r = Math.round(n);
  return r > 0 ? `+${r}` : `${r}`;
}

export function seatpostAdvice(sbDiff: number): string {
  if (sbDiff < -10) return "建議配 15–20 mm 後退座管";
  if (sbDiff > 12) return "直座管＋坐墊往前推";
  return "原廠 0 mm 直座管即可";
}

export function extraYFromOffset(integratedOffset: boolean): number {
  return integratedOffset ? 14 : 0;
}

export function calculateSize(
  geo: SizeGeo,
  model: Pick<BikeModel, "clampHalf" | "maxSpacers">,
  cockpit: CockpitSetup,
  inputs: FitInputs,
): CalcRow {
  const extraY = extraYFromOffset(cockpit.integratedOffset);
  const htaR = toRad(geo.hta);
  const betaR = toRad(90 - geo.hta + cockpit.stemAngle);
  const sEff = cockpit.spacers + model.clampHalf;

  const actualHX =
    geo.reach - sEff * Math.cos(htaR) + cockpit.stemLen * Math.cos(betaR);
  const actualHY =
    geo.stack +
    sEff * Math.sin(htaR) +
    cockpit.stemLen * Math.sin(betaR) +
    extraY;

  const dX = actualHX - inputs.targetHX;
  const dY = actualHY - inputs.targetHY;
  const dist = Math.hypot(dX, dY);

  const a = -Math.cos(htaR);
  const b = Math.cos(betaR);
  const c = Math.sin(htaR);
  const d = Math.sin(betaR);
  const det = a * d - b * c;
  const rhs1 = inputs.targetHX - geo.reach;
  const rhs2 = inputs.targetHY - geo.stack - extraY;
  const reqSEff = (rhs1 * d - b * rhs2) / det;
  const reqStem = (a * rhs2 - rhs1 * c) / det;
  const reqSpacers = reqSEff - model.clampHalf;

  const stX = inputs.saddleHeight * Math.cos(toRad(geo.sta));
  const naturalSB = stX - inputs.saddleNose;
  const sbDiff = naturalSB - inputs.targetSB;
  const estKoubi = inputs.baseKoubi !== null ? inputs.baseKoubi + dX : null;

  const stemOk = reqStem >= 75 && reqStem <= 125;
  const spacerOk = reqSpacers >= 0 && reqSpacers <= model.maxSpacers + 5;
  const feasible = stemOk && spacerOk;

  let fitLabel = "超出建議範圍";
  let fitTone: Tone = "danger";
  if (
    feasible &&
    reqStem >= 80 &&
    reqStem <= 115 &&
    reqSpacers >= 5 &&
    reqSpacers <= model.maxSpacers
  ) {
    fitLabel = "可直接對齊";
    fitTone = "success";
  } else if (feasible || (Math.abs(dX) <= 15 && Math.abs(dY) <= 15)) {
    fitLabel = "勉強可微調";
    fitTone = "warning";
  }

  return {
    size: geo.size,
    stack: geo.stack,
    reach: geo.reach,
    hta: geo.hta,
    sta: geo.sta,
    actualHX,
    actualHY,
    dX,
    dY,
    dist,
    reqStem,
    reqSpacers,
    naturalSB,
    sbDiff,
    estKoubi,
    fitLabel,
    fitTone,
    feasible,
    seatpostAdvice: seatpostAdvice(sbDiff),
  };
}

export function calculateModel(
  model: BikeModel,
  cockpit: CockpitSetup,
  inputs: FitInputs,
): CalcRow[] {
  return model.sizes.map((geo) => calculateSize(geo, model, cockpit, inputs));
}

export function pickBestIndex(results: CalcRow[], maxSpacers: number): number {
  let best = 0;
  let bestScore = Infinity;
  results.forEach((r, idx) => {
    const stemPenalty =
      r.reqStem < 80 ? (80 - r.reqStem) * 3 : r.reqStem > 120 ? (r.reqStem - 120) * 3 : 0;
    const spPenalty =
      r.reqSpacers < 0
        ? Math.abs(r.reqSpacers) * 4
        : r.reqSpacers > maxSpacers
          ? (r.reqSpacers - maxSpacers) * 3
          : 0;
    const score = r.dist + stemPenalty + spPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = idx;
    }
  });
  return best;
}

export function idealFrameRange(targetHX: number, targetHY: number): {
  idealStack: number;
  idealReach: number;
} {
  const htaR = toRad(72.0);
  const betaR = toRad(90 - 72.0 - 6);
  const sEff = 25 + 20;
  const idealStack = Math.round(
    targetHY - sEff * Math.sin(htaR) - 90 * Math.sin(betaR),
  );
  const idealReach = Math.round(
    targetHX + sEff * Math.cos(htaR) - 90 * Math.cos(betaR),
  );
  return { idealStack, idealReach };
}
