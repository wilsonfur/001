import { fmtSigned } from "./fit";
import type { CalcRow } from "./fit";
import type { FitSession } from "./storage";

export function buildFittingSummary(args: {
  session: FitSession;
  modelName: string;
  row: CalcRow;
  stem: number;
  angle: number;
  spacers: number;
  integratedOffset: boolean;
  saddleNose: number;
}): string {
  const { session, modelName, row, stem, angle, spacers, integratedOffset, saddleNose } = args;
  const angleLabel = angle > 0 ? `+${angle}` : `${angle}`;
  const lines = [
    "SIZING 車架配對結果",
    session.clientName.trim() ? `客戶：${session.clientName.trim()}` : "客戶：未填寫",
    `日期：${new Date().toLocaleDateString("zh-TW")}`,
    "",
    "【騎士目標】",
    `HX ${session.hx} mm／HY ${session.hy} mm`,
    `座高 ${session.sh} mm／坐墊後退 SB ${session.sb} mm`,
    session.koubi.trim() ? `基準口鼻 ${session.koubi} mm` : "基準口鼻：未填",
    `坐墊中心到鞍鼻 ${saddleNose} mm`,
    `曲柄 ${session.crank} mm／彎把 Reach ${session.barReach} mm／寬度 ${session.barWidth} mm`,
    "",
    "【建議車架與把組】",
    `${modelName} ${row.size}`,
    `Stack ${row.stack}／Reach ${row.reach}／座管角 ${row.sta}°`,
    `龍頭 ${stem} mm、${angleLabel}°、墊片＋上蓋 ${spacers} mm${integratedOffset ? "、一體把校正 +14 mm" : ""}`,
    `實際 HX/HY ${Math.round(row.actualHX)} / ${Math.round(row.actualHY)} mm`,
    `差額 ΔX/ΔY ${fmtSigned(row.dX)} / ${fmtSigned(row.dY)} mm`,
    `對齊目標需配：龍頭 ${Math.round(row.reqStem)} mm、墊片 ${Math.round(row.reqSpacers)} mm`,
    `直座管自然 SB ${Math.round(row.naturalSB)} mm（${fmtSigned(row.sbDiff)}）`,
    row.seatpostAdvice,
    row.estKoubi !== null ? `推估口鼻約 ${Math.round(row.estKoubi)} mm` : "推估口鼻：—",
    `配適評估：${row.fitLabel}`,
  ];
  if (session.riderNotes.trim()) {
    lines.push("", `【騎士備註】`, session.riderNotes.trim());
  }
  if (session.discomfort.trim()) {
    lines.push("", `【不適描述】`, session.discomfort.trim());
  }
  lines.push("", "— simnabike SIZING");
  return lines.join("\n");
}

export function lineShareUrl(text: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}
