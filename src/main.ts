import "./styles.css";
import {
  ANGLE_OPTIONS,
  BAR_REACH_OPTIONS,
  BAR_WIDTH_OPTIONS,
  BUILTIN_MODELS,
  CRANK_OPTIONS,
  PRESETS,
  SADDLE_PRESETS,
  STEM_OPTIONS,
  type BikeModel,
  type SizeGeo,
} from "./data/catalog";
import { renderScatter, type ChartPoint } from "./lib/chart";
import {
  calculateModel,
  calculateSize,
  fmtSigned,
  idealFrameRange,
  numOr,
  pickBestIndex,
  type CalcRow,
  type CockpitSetup,
  type FitInputs,
} from "./lib/fit";
import { buildFittingSummary, lineShareUrl } from "./lib/share";
import {
  exportCustomFrames,
  loadCustomFrames,
  loadPins,
  loadRecords,
  loadSession,
  loadTheme,
  parseImportedFrames,
  saveCustomFrames,
  savePins,
  saveRecords,
  saveSession,
  saveTheme,
  type FitSession,
  type FittingRecord,
  type PinnedSetup,
  type ThemePref,
} from "./lib/storage";

type View = "fit" | "frames" | "compare" | "records";

interface FrameDraft {
  id: string | null;
  name: string;
  note: string;
  defaultStem: string;
  defaultAngle: string;
  defaultSpacers: string;
  maxSpacers: string;
  clampHalf: string;
  barReach: string;
  sizes: Array<{ size: string; stack: string; reach: string; hta: string; sta: string }>;
}

const appRoot = document.querySelector<HTMLDivElement>("#app");
if (!appRoot) throw new Error("找不到 #app");
const app: HTMLDivElement = appRoot;

const state = {
  view: "fit" as View,
  session: defaultSession(),
  customFrames: loadCustomFrames(),
  records: loadRecords(),
  pins: loadPins(),
  theme: loadTheme(),
  recordQuery: "",
  advancedOpen: window.innerWidth >= 1100,
  installPrompt: null as BeforeInstallPromptEvent | null,
  draft: emptyDraft(),
  notice: "",
};

hydrateSession();
applyTheme(state.theme);
render();
bindGlobalEvents();
registerInstallPrompt();

function defaultSession(): FitSession {
  const preset = PRESETS[0];
  const model = BUILTIN_MODELS[0];
  return {
    presetId: preset.id,
    hx: preset.hx,
    hy: preset.hy,
    sh: preset.sh,
    sb: preset.sb,
    koubi: preset.koubi,
    saddleChoice: preset.saddle,
    saddleCustom: preset.saddle,
    crank: "170",
    barReach: String(model.barReach),
    barWidth: "400",
    riderNotes: "",
    discomfort: "",
    modelId: model.id,
    stem: String(model.defaultStem),
    angle: String(model.defaultAngle),
    spacers: String(model.defaultSpacers),
    integratedOffset: false,
    clientName: "",
  };
}

function emptyDraft(): FrameDraft {
  return {
    id: null,
    name: "",
    note: "",
    defaultStem: "90",
    defaultAngle: "-6",
    defaultSpacers: "30",
    maxSpacers: "40",
    clampHalf: "20",
    barReach: "75",
    sizes: [{ size: "M", stack: "540", reach: "380", hta: "72.5", sta: "74.0" }],
  };
}

function hydrateSession(): void {
  const saved = loadSession();
  if (!saved) return;
  state.session = { ...defaultSession(), ...saved };
}

function allModels(): BikeModel[] {
  return [...BUILTIN_MODELS, ...state.customFrames];
}

function currentModel(): BikeModel {
  return allModels().find((m) => m.id === state.session.modelId) ?? BUILTIN_MODELS[0];
}

function saddleNose(): number {
  if (state.session.saddleChoice === "custom") {
    return numOr(state.session.saddleCustom, 118);
  }
  return numOr(state.session.saddleChoice, 118);
}

function fitInputs(): FitInputs {
  return {
    targetHX: numOr(state.session.hx, 430),
    targetHY: numOr(state.session.hy, 590),
    saddleHeight: numOr(state.session.sh, 670),
    targetSB: numOr(state.session.sb, 50),
    baseKoubi: state.session.koubi.trim() === "" ? null : numOr(state.session.koubi, 610),
    saddleNose: saddleNose(),
  };
}

function cockpit(): CockpitSetup {
  return {
    stemLen: numOr(state.session.stem, 80),
    stemAngle: numOr(state.session.angle, -6),
    spacers: numOr(state.session.spacers, 35),
    integratedOffset: state.session.integratedOffset,
  };
}

function persistSession(): void {
  saveSession(state.session);
}

function applyTheme(theme: ThemePref): void {
  state.theme = theme;
  saveTheme(theme);
  if (theme === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function optionList(values: Array<string | number>, selected: string, suffix = ""): string {
  return values
    .map((value) => {
      const v = String(value);
      const label =
        suffix === "°"
          ? `${Number(v) > 0 ? `+${v}` : v}°`
          : `${v}${suffix}`;
      return `<option value="${escapeHtml(v)}"${v === selected ? " selected" : ""}>${escapeHtml(label)}</option>`;
    })
    .join("");
}

function currentResults(): { model: BikeModel; rows: CalcRow[]; bestIndex: number; best: CalcRow } {
  const model = currentModel();
  const rows = calculateModel(model, cockpit(), fitInputs());
  const bestIndex = pickBestIndex(rows, model.maxSpacers);
  return { model, rows, bestIndex, best: rows[bestIndex] };
}

function render(): void {
  persistSession();
  app.innerHTML = `
    <div class="app-shell">
      ${renderTopbar()}
      <main class="page">
        ${state.notice ? `<div class="callout" role="status">${escapeHtml(state.notice)}</div>` : ""}
        ${renderInstallBanner()}
        ${state.view === "fit" ? renderFitView() : ""}
        ${state.view === "frames" ? renderFramesView() : ""}
        ${state.view === "compare" ? renderCompareView() : ""}
        ${state.view === "records" ? renderRecordsView() : ""}
      </main>
      ${renderNav()}
    </div>
  `;
}

function renderTopbar(): string {
  const themeLabel = state.theme === "dark" ? "淺色" : state.theme === "light" ? "深色" : "外觀";
  return `
    <header class="topbar">
      <div class="brand">
        <img class="brand-mark" src="/favicon.svg" alt="" />
        <div>
          <h1>SIZING 車架配對計算器</h1>
          <p>simnabike · 車架尺寸與騎姿配對</p>
        </div>
      </div>
      <div class="top-actions">
        <button class="ghost-btn" type="button" data-action="cycle-theme">${themeLabel}</button>
      </div>
    </header>
  `;
}

function renderInstallBanner(): string {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  if (standalone) return "";
  if (state.installPrompt) {
    return `<div class="install-banner"><span>可安裝到主畫面，車店沒網路也能用。</span><button class="primary-btn" type="button" data-action="install">安裝 App</button></div>`;
  }
  const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (iOS) {
    return `<div class="install-banner"><span>iPhone／iPad：點分享，再選「加入主畫面」。</span></div>`;
  }
  return "";
}

function renderNav(): string {
  const items: Array<[View, string]> = [
    ["fit", "配對"],
    ["frames", "車架"],
    ["compare", "比較"],
    ["records", "紀錄"],
  ];
  return `<nav class="bottom-nav" aria-label="主要功能">${items
    .map(
      ([id, label]) =>
        `<button class="nav-btn${state.view === id ? " is-active" : ""}" type="button" data-view="${id}">${label}</button>`,
    )
    .join("")}</nav>`;
}

function renderFitView(): string {
  const { model } = currentResults();
  return `
    <div class="fit-layout">
      <div class="fit-side">
        ${renderRiderCard()}
        ${renderBikeCard(model)}
      </div>
      <div id="live-results">${renderLiveResults()}</div>
    </div>
    <div id="live-details">${renderLiveDetails()}</div>
    ${renderFitSummary()}
  `;
}

function renderFitSummary(): string {
  const { model, best } = currentResults();
  const shortName = model.name.replace(/（.*?）/, "").trim();
  return `<a class="fit-summary" href="#live-results">
    <span>${escapeHtml(shortName)} ${escapeHtml(best.size)}</span>
    <strong>${Math.round(best.actualHX)}/${Math.round(best.actualHY)} · ${escapeHtml(best.fitLabel)}</strong>
  </a>`;
}

function renderRiderCard(): string {
  const s = state.session;
  return `
    <section class="card">
      <h2>1. 騎士目標數據</h2>
      <p class="caption">所有長度單位皆為毫米（mm）。可先套用常用範例，再依現場量測微調。</p>
      <div class="preset-row" style="margin-bottom:12px">
        ${PRESETS.map(
          (p) =>
            `<button class="chip${s.presetId === p.id ? " is-active" : ""}" type="button" data-preset="${p.id}">${escapeHtml(p.label)}</button>`,
        ).join("")}
      </div>
      <div class="grid cols-2">
        ${field("clientName", "客戶姓名（選填）", s.clientName, "text")}
        ${field("hx", "目標 HX（五通到把手中心）", s.hx)}
        ${field("hy", "目標 HY（五通到把手中心）", s.hy)}
        ${field("sh", "座高 HEIGHT", s.sh)}
        ${field("sb", "坐墊後退 SB（鞍鼻）", s.sb)}
      </div>
      <details ${state.advancedOpen ? "open" : ""} data-advanced>
        <summary style="margin:14px 0 10px; font-weight:700">進階騎姿資料</summary>
        <div class="grid cols-2">
          ${field("koubi", "基準口鼻（坐墊鼻端到變把虎口）", s.koubi)}
          <div class="field">
            <label for="saddleChoice">坐墊類型／中心到鞍鼻距離</label>
            <select id="saddleChoice" data-field="saddleChoice">
              ${SADDLE_PRESETS.map(
                (opt) =>
                  `<option value="${opt.value}"${s.saddleChoice === opt.value ? " selected" : ""}>${escapeHtml(opt.label)}</option>`,
              ).join("")}
            </select>
          </div>
          ${
            s.saddleChoice === "custom"
              ? field("saddleCustom", "自訂中心到鞍鼻（mm）", s.saddleCustom)
              : ""
          }
          <div class="field">
            <label for="crank">曲柄長度</label>
            <select id="crank" data-field="crank">${optionList(CRANK_OPTIONS, s.crank, " mm")}</select>
          </div>
          <div class="field">
            <label for="barReach">彎把 Reach</label>
            <select id="barReach" data-field="barReach">${optionList(BAR_REACH_OPTIONS, s.barReach, " mm")}</select>
          </div>
          <div class="field">
            <label for="barWidth">彎把寬度</label>
            <select id="barWidth" data-field="barWidth">${optionList(BAR_WIDTH_OPTIONS, s.barWidth, " mm")}</select>
          </div>
        </div>
        <div class="grid" style="margin-top:12px">
          <div class="field">
            <label for="riderNotes">騎士備註</label>
            <textarea id="riderNotes" data-field="riderNotes">${escapeHtml(s.riderNotes)}</textarea>
          </div>
          <div class="field">
            <label for="discomfort">不適描述</label>
            <textarea id="discomfort" data-field="discomfort" placeholder="例如：長途後手麻、肩頸緊、膝蓋外側不適">${escapeHtml(s.discomfort)}</textarea>
          </div>
        </div>
      </details>
    </section>
  `;
}

function renderBikeCard(model: BikeModel): string {
  const s = state.session;
  return `
    <section class="card" style="margin-top:16px">
      <h2>2. 選擇車架與把組條件</h2>
      <p class="caption">${escapeHtml(model.note)}</p>
      <div class="grid cols-2">
        <div class="field">
          <label for="modelId">目標車架</label>
          <select id="modelId" data-field="modelId">
            ${allModels()
              .map(
                (m) =>
                  `<option value="${escapeHtml(m.id)}"${m.id === s.modelId ? " selected" : ""}>${escapeHtml(m.name)}</option>`,
              )
              .join("")}
          </select>
        </div>
        <div class="field">
          <label for="stem">龍頭長度</label>
          <select id="stem" data-field="stem">${optionList(STEM_OPTIONS, s.stem, " mm")}</select>
        </div>
        <div class="field">
          <label for="angle">龍頭角度</label>
          <select id="angle" data-field="angle">${optionList(ANGLE_OPTIONS, s.angle, "°")}</select>
        </div>
        ${field("spacers", "墊片＋上蓋高度（mm）", s.spacers)}
      </div>
      <label class="toggle" style="margin-top:12px">
        <input type="checkbox" data-field="integratedOffset" ${s.integratedOffset ? "checked" : ""} />
        <span>套用一體把實測校正（+14 mm 垂直高度，對應 AB07 上緣延伸實測 620 mm）</span>
      </label>
    </section>
  `;
}

function field(name: keyof FitSession, label: string, value: string, type = "number"): string {
  return `<div class="field">
    <label for="${name}">${escapeHtml(label)}</label>
    <input id="${name}" data-field="${name}" type="${type}" ${type === "number" ? 'inputmode="decimal" step="any"' : ""} value="${escapeHtml(value)}" />
  </div>`;
}

function renderLiveResults(): string {
  const { model, rows, best } = currentResults();
  const inputs = fitInputs();
  const setup = cockpit();
  const anyFeasible = rows.some((r) => r.feasible);
  const ideal = idealFrameRange(inputs.targetHX, inputs.targetHY);
  const summary = buildFittingSummary({
    session: state.session,
    modelName: model.name,
    row: best,
    stem: setup.stemLen,
    angle: setup.stemAngle,
    spacers: setup.spacers,
    integratedOffset: setup.integratedOffset,
    saddleNose: inputs.saddleNose,
  });
  const shareHref = lineShareUrl(summary);

  return `
    <section class="card">
      <h2>3. 最適尺寸建議</h2>
      <div class="hero-size">
        <div>
          <div class="muted">${escapeHtml(model.name)}</div>
          <b data-best-size>${escapeHtml(best.size)}</b>
        </div>
        <span class="badge ${best.fitTone}" data-fit-label>${escapeHtml(best.fitLabel)}</span>
      </div>
      <p>${
        anyFeasible
          ? `以目前設定來看，${escapeHtml(model.name)} 最接近目標的是 ${escapeHtml(best.size)}；在 ${setup.stemLen} mm、${setup.stemAngle}° 龍頭配 ${setup.spacers} mm 墊片下，把手中心落在 HX ${Math.round(best.actualHX)}／HY ${Math.round(best.actualHY)} mm。`
          : `${escapeHtml(model.name)} 全尺寸都難以在正常龍頭與墊片上限內直接對齊目標（HX ${inputs.targetHX}／HY ${inputs.targetHY} mm）；相對最接近的是 ${escapeHtml(best.size)}，但仍需調整把組或改看其他幾何車架。`
      }</p>
      <div class="metrics">
        <div class="metric ${best.fitTone}">
          <strong>${escapeHtml(best.size)}</strong>
          <span>最接近尺寸</span>
          <small>Stack ${best.stack}／Reach ${best.reach}</small>
        </div>
        <div class="metric">
          <strong data-actual-hxhy>${Math.round(best.actualHX)} / ${Math.round(best.actualHY)}</strong>
          <span>實際 HX / HY（mm）</span>
          <small>${setup.stemLen} mm、${setup.stemAngle}°、墊 ${setup.spacers} mm</small>
        </div>
        <div class="metric ${Math.abs(best.dX) <= 10 && Math.abs(best.dY) <= 10 ? "success" : "warning"}">
          <strong>${fmtSigned(best.dX)} / ${fmtSigned(best.dY)} mm</strong>
          <span>與目標差額（ΔX / ΔY）</span>
          <small>${best.estKoubi !== null ? `推估口鼻約 ${Math.round(best.estKoubi)} mm` : "相對目標把手中心"}</small>
        </div>
        <div class="metric ${Math.abs(best.sbDiff) <= 10 ? "success" : "warning"}">
          <strong>${Math.round(best.naturalSB)} mm</strong>
          <span>直座管自然 SB</span>
          <small>${escapeHtml(best.seatpostAdvice)}</small>
        </div>
      </div>
      ${
        anyFeasible
          ? ""
          : `<div class="callout"><strong>建議理想車架幾何範圍</strong>以 90 mm、-6° 龍頭搭配約 25 mm 墊片推算，目標 HX ${inputs.targetHX}／HY ${inputs.targetHY} mm 適合找 Stack 約 ${ideal.idealStack - 10}–${ideal.idealStack + 10} mm、Reach 約 ${ideal.idealReach - 10}–${ideal.idealReach + 10} mm 的車架。</div>`
      }
      <div class="action-row" style="margin-top:14px">
        <button class="primary-btn" type="button" data-action="pin-best">釘選此設定</button>
        <button class="ghost-btn" type="button" data-action="save-record">儲存配對紀錄</button>
        <a class="ghost-btn" data-line-share href="${shareHref}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;text-decoration:none">分享到 LINE</a>
      </div>
    </section>
  `;
}

function renderLiveDetails(): string {
  const { rows, bestIndex } = currentResults();
  const inputs = fitInputs();
  return `
    <section class="card">
      <h2>4. 全尺寸試算對照表</h2>
      <p class="caption">「對齊目標需配」為精準命中目標 HX／HY 所需的理論龍頭長度與墊片高度；高亮列為目前最接近尺寸。</p>
      <div class="size-cards">
        ${rows.map((row, idx) => renderSizeCard(row, idx === bestIndex)).join("")}
      </div>
      <div class="table-wrap desktop-only">
        <table>
          <thead>
            <tr>
              <th>尺寸</th><th>Stack / Reach</th><th>座管角</th><th>實際 HX / HY</th><th>差額 ΔX / ΔY</th>
              <th>對齊目標需配</th><th>直座管自然 SB</th><th>推估口鼻</th><th>配適評估</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (row, idx) => `<tr class="${idx === bestIndex ? "is-best" : ""}">
                  <td>${escapeHtml(row.size)}</td>
                  <td>${row.stack} / ${row.reach}</td>
                  <td>${row.sta}°</td>
                  <td>${Math.round(row.actualHX)} / ${Math.round(row.actualHY)}</td>
                  <td>${fmtSigned(row.dX)} / ${fmtSigned(row.dY)}</td>
                  <td>龍頭 ${Math.round(row.reqStem)} mm／墊片 ${Math.round(row.reqSpacers)} mm</td>
                  <td>${Math.round(row.naturalSB)} mm (${fmtSigned(row.sbDiff)})<br><small>${escapeHtml(row.seatpostAdvice)}</small></td>
                  <td>${row.estKoubi !== null ? `${Math.round(row.estKoubi)} mm` : "—"}</td>
                  <td><span class="badge ${row.fitTone}">${escapeHtml(row.fitLabel)}</span></td>
                </tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2>5. 把手中心落點分布圖（HX vs HY）</h2>
      <p class="caption">橫軸為前伸 HX（mm），縱軸為高度 HY（mm）；可一眼看出各尺寸與騎士目標及 SL8 49 實測基準的相對位置。</p>
      ${renderScatter(chartPoints(rows, bestIndex, inputs))}
      <div class="legend">
        <span><i style="background:var(--accent)"></i>候選尺寸</span>
        <span><i style="background:var(--accent-2)"></i>最接近尺寸</span>
        <span><i style="background:var(--danger)"></i>騎士目標</span>
        <span><i style="background:#7a5cff"></i>SL8 49 實測</span>
        <span><i style="background:#4c6fff"></i>已釘選設定</span>
      </div>
    </section>
  `;
}

function renderSizeCard(row: CalcRow, best: boolean): string {
  return `<article class="size-card${best ? " is-best" : ""}">
    <header>
      <strong>${escapeHtml(row.size)}</strong>
      <span class="badge ${row.fitTone}">${escapeHtml(row.fitLabel)}</span>
    </header>
    <div class="kv">
      <span>Stack / Reach</span><b>${row.stack} / ${row.reach}</b>
      <span>座管角</span><b>${row.sta}°</b>
      <span>實際 HX / HY</span><b>${Math.round(row.actualHX)} / ${Math.round(row.actualHY)}</b>
      <span>差額 ΔX / ΔY</span><b>${fmtSigned(row.dX)} / ${fmtSigned(row.dY)}</b>
      <span>對齊需配</span><b>龍頭 ${Math.round(row.reqStem)}／墊 ${Math.round(row.reqSpacers)}</b>
      <span>自然 SB</span><b>${Math.round(row.naturalSB)} mm (${fmtSigned(row.sbDiff)})</b>
      <span>推估口鼻</span><b>${row.estKoubi !== null ? `${Math.round(row.estKoubi)} mm` : "—"}</b>
      <span>座管建議</span><b>${escapeHtml(row.seatpostAdvice)}</b>
    </div>
  </article>`;
}

function chartPoints(rows: CalcRow[], bestIndex: number, inputs: FitInputs): ChartPoint[] {
  const points: ChartPoint[] = rows.map((row, idx) => ({
    x: Math.round(row.actualHX),
    y: Math.round(row.actualHY),
    label: `${row.size}`,
    series: "size",
    emphasis: idx === bestIndex,
  }));
  points.push({
    x: Math.round(inputs.targetHX),
    y: Math.round(inputs.targetHY),
    label: "目標位置",
    series: "target",
  });
  points.push({ x: 430, y: 590, label: "SL8 49 實測", series: "reference" });
  for (const pin of state.pins) {
    const row = pinRow(pin);
    points.push({
      x: Math.round(row.actualHX),
      y: Math.round(row.actualHY),
      label: pin.label,
      series: "pin",
    });
  }
  return points;
}

function pinRow(pin: PinnedSetup): CalcRow {
  const geo: SizeGeo = {
    size: pin.size,
    stack: pin.stack,
    reach: pin.reach,
    hta: pin.hta,
    sta: pin.sta,
  };
  return calculateSize(
    geo,
    { clampHalf: pin.clampHalf, maxSpacers: pin.maxSpacers },
    {
      stemLen: pin.stem,
      stemAngle: pin.angle,
      spacers: pin.spacers,
      integratedOffset: pin.integratedOffset,
    },
    fitInputs(),
  );
}

function renderFramesView(): string {
  const d = state.draft;
  return `
    <section class="card">
      <h2>內建車架幾何庫</h2>
      <p class="caption">以下幾何已依起始設計驗證，可直接用於配對試算。</p>
      <div class="frame-list">
        ${BUILTIN_MODELS.map((model) => renderFrameItem(model, false)).join("")}
      </div>
    </section>
    <section class="card">
      <h2>自訂車架</h2>
      <p class="caption">新增或編輯後會存在這台裝置的 localStorage，也可匯出／匯入 JSON 備份。</p>
      <div class="toolbar" style="margin-bottom:12px">
        <button class="primary-btn" type="button" data-action="new-frame">新增車架</button>
        <button class="ghost-btn" type="button" data-action="export-frames">匯出 JSON</button>
        <label class="ghost-btn" style="display:inline-flex;align-items:center">匯入 JSON
          <input class="sr-only" type="file" accept="application/json" data-action="import-frames" />
        </label>
      </div>
      <div class="frame-list">
        ${
          state.customFrames.length
            ? state.customFrames.map((model) => renderFrameItem(model, true)).join("")
            : `<div class="empty">尚未新增自訂車架。</div>`
        }
      </div>
    </section>
    <section class="card">
      <h2>${d.id ? "編輯自訂車架" : "新增自訂車架"}</h2>
      <div class="grid cols-2">
        ${draftField("name", "車架名稱", d.name, "text")}
        ${draftField("note", "備註", d.note, "text")}
        ${draftField("defaultStem", "預設龍頭（mm）", d.defaultStem)}
        ${draftField("defaultAngle", "預設角度（°）", d.defaultAngle)}
        ${draftField("defaultSpacers", "預設墊片（mm）", d.defaultSpacers)}
        ${draftField("maxSpacers", "墊片上限（mm）", d.maxSpacers)}
        ${draftField("clampHalf", "夾座半高（mm）", d.clampHalf)}
        ${draftField("barReach", "原廠彎把 Reach（mm）", d.barReach)}
      </div>
      <h3 style="margin-top:16px">尺寸幾何</h3>
      ${d.sizes
        .map(
          (size, idx) => `<div class="grid cols-4" style="margin-bottom:8px" data-size-row="${idx}">
            ${draftField(`size-${idx}`, "尺寸", size.size, "text")}
            ${draftField(`stack-${idx}`, "Stack", size.stack)}
            ${draftField(`reach-${idx}`, "Reach", size.reach)}
            ${draftField(`hta-${idx}`, "頭管角", size.hta)}
            ${draftField(`sta-${idx}`, "座管角", size.sta)}
            <button class="danger-btn" type="button" data-action="remove-size" data-index="${idx}">刪除此尺寸</button>
          </div>`,
        )
        .join("")}
      <div class="action-row">
        <button class="ghost-btn" type="button" data-action="add-size">新增尺寸</button>
        <button class="primary-btn" type="button" data-action="save-frame">儲存車架</button>
      </div>
    </section>
  `;
}

function draftField(name: string, label: string, value: string, type = "number"): string {
  return `<div class="field">
    <label for="draft-${name}">${escapeHtml(label)}</label>
    <input id="draft-${name}" data-draft="${name}" type="${type}" ${type === "number" ? 'inputmode="decimal" step="any"' : ""} value="${escapeHtml(value)}" />
  </div>`;
}

function renderFrameItem(model: BikeModel, custom: boolean): string {
  return `<article class="frame-item">
    <header>
      <div>
        <strong>${escapeHtml(model.name)}</strong>
        <div class="muted">${model.sizes.map((s) => escapeHtml(s.size)).join("、")}</div>
      </div>
      <div class="action-row">
        <button class="ghost-btn" type="button" data-action="use-frame" data-id="${escapeHtml(model.id)}">用於配對</button>
        ${
          custom
            ? `<button class="ghost-btn" type="button" data-action="edit-frame" data-id="${escapeHtml(model.id)}">編輯</button>
               <button class="danger-btn" type="button" data-action="delete-frame" data-id="${escapeHtml(model.id)}">刪除</button>`
            : `<button class="ghost-btn" type="button" data-action="clone-frame" data-id="${escapeHtml(model.id)}">複製為自訂</button>`
        }
      </div>
    </header>
    <p class="caption" style="margin:8px 0 0">${escapeHtml(model.note)}</p>
  </article>`;
}

function renderCompareView(): string {
  return `
    <section class="card">
      <h2>多車並列比較</h2>
      <p class="caption">最多釘選 3 組車架＋座艙設定，例如 SL8 49、Elara 52、OSTRO Gen 03 52。比較結果會依目前騎士目標即時重算。</p>
      <div class="action-row" style="margin-bottom:12px">
        <button class="primary-btn" type="button" data-action="pin-best">釘選目前建議</button>
        <button class="ghost-btn" type="button" data-action="clear-pins">清除全部釘選</button>
      </div>
      ${
        state.pins.length
          ? `<div class="pin-grid">${state.pins.map((pin) => renderPinCard(pin)).join("")}</div>`
          : `<div class="empty">尚未釘選任何設定。請先到「配對」頁選擇車架，再按「釘選此設定」。</div>`
      }
    </section>
    <section class="card">
      <h2>比較落點圖</h2>
      ${renderScatter(compareChartPoints())}
    </section>
  `;
}

function renderPinCard(pin: PinnedSetup): string {
  const row = pinRow(pin);
  return `<article class="pin-card">
    <header>
      <div>
        <strong>${escapeHtml(pin.size)}</strong>
        <div class="muted">${escapeHtml(pin.modelName)}</div>
      </div>
      <button class="danger-btn" type="button" data-action="unpin" data-id="${escapeHtml(pin.id)}">移除</button>
    </header>
    <div class="kv" style="margin-top:10px">
      <span>Stack / Reach</span><b>${pin.stack} / ${pin.reach}</b>
      <span>把組</span><b>${pin.stem} mm、${pin.angle}°、墊 ${pin.spacers}</b>
      <span>實際 HX / HY</span><b>${Math.round(row.actualHX)} / ${Math.round(row.actualHY)}</b>
      <span>差額 ΔX / ΔY</span><b>${fmtSigned(row.dX)} / ${fmtSigned(row.dY)}</b>
      <span>對齊需配</span><b>龍頭 ${Math.round(row.reqStem)}／墊 ${Math.round(row.reqSpacers)}</b>
      <span>評估</span><b>${escapeHtml(row.fitLabel)}</b>
    </div>
  </article>`;
}

function compareChartPoints(): ChartPoint[] {
  const inputs = fitInputs();
  const points: ChartPoint[] = [
    { x: Math.round(inputs.targetHX), y: Math.round(inputs.targetHY), label: "目標位置", series: "target" },
    { x: 430, y: 590, label: "SL8 49 實測", series: "reference" },
  ];
  for (const pin of state.pins) {
    const row = pinRow(pin);
    points.push({
      x: Math.round(row.actualHX),
      y: Math.round(row.actualHY),
      label: pin.label,
      series: "pin",
    });
  }
  if (points.length === 2) {
    const { rows, bestIndex } = currentResults();
    return chartPoints(rows, bestIndex, inputs);
  }
  return points;
}

function renderRecordsView(): string {
  const q = state.recordQuery.trim().toLowerCase();
  const records = state.records.filter((record) => {
    if (!q) return true;
    return [record.clientName, record.modelName, record.size, record.notes, record.date]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
  return `
    <section class="card">
      <h2>客戶配對紀錄</h2>
      <p class="caption">紀錄只存在這台裝置。可搜尋客戶姓名、車架或備註，並重新載入當時的量測與車架設定。</p>
      <div class="grid cols-2">
        <div class="field">
          <label for="recordQuery">搜尋紀錄</label>
          <input id="recordQuery" data-record-query type="search" value="${escapeHtml(state.recordQuery)}" placeholder="客戶姓名、車架、備註" />
        </div>
        <div class="field">
          <label for="clientNameRecord">目前客戶姓名</label>
          <input id="clientNameRecord" data-field="clientName" type="text" value="${escapeHtml(state.session.clientName)}" />
        </div>
      </div>
      <div class="action-row" style="margin:12px 0">
        <button class="primary-btn" type="button" data-action="save-record">儲存目前配對</button>
      </div>
      <div class="record-list">
        ${
          records.length
            ? records.map((record) => renderRecordItem(record)).join("")
            : `<div class="empty">沒有符合的紀錄。</div>`
        }
      </div>
    </section>
  `;
}

function renderRecordItem(record: FittingRecord): string {
  return `<article class="record-item">
    <header>
      <div>
        <strong>${escapeHtml(record.clientName || "未命名客戶")}</strong>
        <div class="muted">${escapeHtml(record.date)} · ${escapeHtml(record.modelName)} ${escapeHtml(record.size)}</div>
      </div>
      <div class="action-row">
        <button class="ghost-btn" type="button" data-action="load-record" data-id="${escapeHtml(record.id)}">載入</button>
        <button class="danger-btn" type="button" data-action="delete-record" data-id="${escapeHtml(record.id)}">刪除</button>
      </div>
    </header>
    <p class="caption" style="margin:8px 0 0; white-space:pre-wrap">${escapeHtml(record.summary)}</p>
  </article>`;
}

function refreshLiveResults(): void {
  const mount = document.querySelector("#live-results");
  if (mount) mount.innerHTML = renderLiveResults();
  const details = document.querySelector("#live-details");
  if (details) details.innerHTML = renderLiveDetails();
  const summary = document.querySelector(".fit-summary");
  if (summary) summary.outerHTML = renderFitSummary();
}

function bindGlobalEvents(): void {
  app.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    const viewBtn = target.closest<HTMLElement>("[data-view]");
    if (viewBtn?.dataset.view) {
      state.view = viewBtn.dataset.view as View;
      state.notice = "";
      render();
      return;
    }
    const presetBtn = target.closest<HTMLElement>("[data-preset]");
    if (presetBtn?.dataset.preset) {
      applyPreset(presetBtn.dataset.preset);
      render();
      return;
    }
    const actionEl = target.closest<HTMLElement>("[data-action]");
    if (!actionEl) return;
    void handleAction(actionEl);
  });

  app.addEventListener("input", (event) => {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (target.dataset.field) {
      updateSessionField(target);
      if (state.view === "fit") refreshLiveResults();
      else persistSession();
      return;
    }
    if (target.dataset.draft && target instanceof HTMLInputElement) {
      updateDraftField(target);
      return;
    }
    if (target.dataset.recordQuery !== undefined) {
      state.recordQuery = target.value;
      const list = document.querySelector(".record-list");
      if (list) {
        const wrap = document.createElement("div");
        wrap.innerHTML = renderRecordsView();
        const next = wrap.querySelector(".record-list");
        if (next) list.replaceWith(next);
      }
    }
  });

  app.addEventListener("change", (event) => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.dataset.field === "modelId" || target.dataset.field === "saddleChoice") {
      updateSessionField(target);
      render();
      return;
    }
    if (target.dataset.action === "import-frames" && target instanceof HTMLInputElement && target.files?.[0]) {
      void importFrames(target.files[0]);
    }
  });

  app.addEventListener("toggle", (event) => {
    const details = event.target as HTMLDetailsElement;
    if (details.matches("[data-advanced]")) state.advancedOpen = details.open;
  }, true);
}

function updateSessionField(target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): void {
  const fieldName = target.dataset.field as keyof FitSession | undefined;
  if (!fieldName) return;
  if (fieldName === "integratedOffset" && target instanceof HTMLInputElement) {
    state.session.integratedOffset = target.checked;
  } else if (fieldName === "modelId") {
    applyModel(target.value);
    return;
  } else {
    (state.session[fieldName] as string) = target.value;
    if (fieldName !== "clientName" && fieldName !== "riderNotes" && fieldName !== "discomfort") {
      state.session.presetId = "";
    }
  }
  persistSession();
}

function applyPreset(id: string): void {
  const preset = PRESETS.find((item) => item.id === id);
  if (!preset) return;
  state.session.presetId = preset.id;
  state.session.hx = preset.hx;
  state.session.hy = preset.hy;
  state.session.sh = preset.sh;
  state.session.sb = preset.sb;
  state.session.koubi = preset.koubi;
  state.session.saddleChoice = preset.saddle;
  state.session.saddleCustom = preset.saddle;
}

function applyModel(id: string): void {
  const model = allModels().find((item) => item.id === id);
  if (!model) return;
  state.session.modelId = model.id;
  state.session.stem = String(model.defaultStem);
  state.session.angle = String(model.defaultAngle);
  state.session.spacers = String(model.defaultSpacers);
  state.session.barReach = String(model.barReach);
  persistSession();
}

async function handleAction(el: HTMLElement): Promise<void> {
  const action = el.dataset.action;
  if (!action) return;
  if (action === "cycle-theme") {
    const order: ThemePref[] = ["system", "light", "dark"];
    const next = order[(order.indexOf(state.theme) + 1) % order.length];
    applyTheme(next);
    render();
    return;
  }
  if (action === "install" && state.installPrompt) {
    await state.installPrompt.prompt();
    state.installPrompt = null;
    render();
    return;
  }
  if (action === "pin-best") {
    pinCurrentBest();
    return;
  }
  if (action === "save-record") {
    saveCurrentRecord();
    return;
  }
  if (action === "use-frame" && el.dataset.id) {
    applyModel(el.dataset.id);
    state.view = "fit";
    render();
    return;
  }
  if (action === "clone-frame" && el.dataset.id) {
    const model = BUILTIN_MODELS.find((item) => item.id === el.dataset.id);
    if (model) loadDraftFromModel({ ...model, name: `${model.name} 自訂` }, null);
    render();
    return;
  }
  if (action === "edit-frame" && el.dataset.id) {
    const model = state.customFrames.find((item) => item.id === el.dataset.id);
    if (model) loadDraftFromModel(model, model.id);
    render();
    return;
  }
  if (action === "delete-frame" && el.dataset.id) {
    state.customFrames = state.customFrames.filter((item) => item.id !== el.dataset.id);
    saveCustomFrames(state.customFrames);
    if (state.session.modelId === el.dataset.id) applyModel("elara");
    state.notice = "已刪除自訂車架。";
    render();
    return;
  }
  if (action === "new-frame") {
    state.draft = emptyDraft();
    render();
    return;
  }
  if (action === "add-size") {
    state.draft.sizes.push({ size: "", stack: "", reach: "", hta: "", sta: "" });
    render();
    return;
  }
  if (action === "remove-size") {
    const index = Number(el.dataset.index);
    if (state.draft.sizes.length > 1) state.draft.sizes.splice(index, 1);
    render();
    return;
  }
  if (action === "save-frame") {
    saveDraftFrame();
    return;
  }
  if (action === "export-frames") {
    downloadText("sizing-custom-frames.json", exportCustomFrames(state.customFrames));
    return;
  }
  if (action === "unpin" && el.dataset.id) {
    state.pins = state.pins.filter((pin) => pin.id !== el.dataset.id);
    savePins(state.pins);
    render();
    return;
  }
  if (action === "clear-pins") {
    state.pins = [];
    savePins(state.pins);
    render();
    return;
  }
  if (action === "load-record" && el.dataset.id) {
    const record = state.records.find((item) => item.id === el.dataset.id);
    if (!record) return;
    state.session = { ...defaultSession(), ...record.session };
    state.view = "fit";
    state.notice = `已載入 ${record.clientName || "未命名客戶"} 的配對紀錄。`;
    render();
    return;
  }
  if (action === "delete-record" && el.dataset.id) {
    state.records = state.records.filter((item) => item.id !== el.dataset.id);
    saveRecords(state.records);
    render();
  }
}

function updateDraftField(target: HTMLInputElement): void {
  const key = target.dataset.draft;
  if (!key) return;
  const sizeMatch = key.match(/^(size|stack|reach|hta|sta)-(\d+)$/);
  if (sizeMatch) {
    const idx = Number(sizeMatch[2]);
    const fieldName = sizeMatch[1] as keyof FrameDraft["sizes"][number];
    if (state.draft.sizes[idx]) state.draft.sizes[idx][fieldName] = target.value;
    return;
  }
  if (key in state.draft && key !== "sizes" && key !== "id") {
    (state.draft[key as keyof FrameDraft] as string) = target.value;
  }
}

function loadDraftFromModel(model: BikeModel, id: string | null): void {
  state.draft = {
    id,
    name: model.name,
    note: model.note,
    defaultStem: String(model.defaultStem),
    defaultAngle: String(model.defaultAngle),
    defaultSpacers: String(model.defaultSpacers),
    maxSpacers: String(model.maxSpacers),
    clampHalf: String(model.clampHalf),
    barReach: String(model.barReach),
    sizes: model.sizes.map((size) => ({
      size: size.size,
      stack: String(size.stack),
      reach: String(size.reach),
      hta: String(size.hta),
      sta: String(size.sta),
    })),
  };
}

function saveDraftFrame(): void {
  const d = state.draft;
  if (!d.name.trim()) {
    state.notice = "請先填寫車架名稱。";
    render();
    return;
  }
  const sizes: SizeGeo[] = [];
  for (const size of d.sizes) {
    if (!size.size.trim()) continue;
    const stack = Number(size.stack);
    const reach = Number(size.reach);
    const hta = Number(size.hta);
    const sta = Number(size.sta);
    if (![stack, reach, hta, sta].every(Number.isFinite)) {
      state.notice = "尺寸的 Stack、Reach、頭管角與座管角都必須是數字。";
      render();
      return;
    }
    sizes.push({ size: size.size.trim(), stack, reach, hta, sta });
  }
  if (!sizes.length) {
    state.notice = "至少需要一個完整尺寸。";
    render();
    return;
  }
  const frame: BikeModel = {
    id: d.id ?? `custom-${crypto.randomUUID()}`,
    name: d.name.trim(),
    defaultStem: numOr(d.defaultStem, 90),
    defaultAngle: numOr(d.defaultAngle, -6),
    defaultSpacers: numOr(d.defaultSpacers, 30),
    maxSpacers: numOr(d.maxSpacers, 40),
    clampHalf: numOr(d.clampHalf, 20),
    barReach: numOr(d.barReach, 75),
    note: d.note.trim() || "自訂車架幾何。",
    sizes,
    custom: true,
  };
  const index = state.customFrames.findIndex((item) => item.id === frame.id);
  if (index >= 0) state.customFrames[index] = frame;
  else state.customFrames.push(frame);
  saveCustomFrames(state.customFrames);
  state.draft = emptyDraft();
  state.notice = `已儲存自訂車架「${frame.name}」。`;
  render();
}

function pinCurrentBest(): void {
  const { model, best } = currentResults();
  const setup = cockpit();
  if (state.pins.length >= 3) {
    state.notice = "最多只能釘選 3 組設定，請先移除一組。";
    render();
    return;
  }
  const pin: PinnedSetup = {
    id: crypto.randomUUID(),
    label: `${model.name} ${best.size}`,
    modelId: model.id,
    modelName: model.name,
    size: best.size,
    stack: best.stack,
    reach: best.reach,
    hta: best.hta,
    sta: best.sta,
    clampHalf: model.clampHalf,
    maxSpacers: model.maxSpacers,
    stem: setup.stemLen,
    angle: setup.stemAngle,
    spacers: setup.spacers,
    integratedOffset: setup.integratedOffset,
    barReach: numOr(state.session.barReach, model.barReach),
  };
  state.pins = [...state.pins, pin];
  savePins(state.pins);
  state.notice = `已釘選 ${pin.label}。`;
  render();
}

function saveCurrentRecord(): void {
  const { model, best } = currentResults();
  const setup = cockpit();
  const summary = buildFittingSummary({
    session: state.session,
    modelName: model.name,
    row: best,
    stem: setup.stemLen,
    angle: setup.stemAngle,
    spacers: setup.spacers,
    integratedOffset: setup.integratedOffset,
    saddleNose: saddleNose(),
  });
  const record: FittingRecord = {
    id: crypto.randomUUID(),
    clientName: state.session.clientName.trim(),
    date: new Date().toLocaleString("zh-TW"),
    notes: state.session.riderNotes,
    discomfort: state.session.discomfort,
    session: { ...state.session },
    modelId: model.id,
    modelName: model.name,
    size: best.size,
    summary,
  };
  state.records = [record, ...state.records];
  saveRecords(state.records);
  state.notice = "已儲存配對紀錄。";
  render();
}

async function importFrames(file: File): Promise<void> {
  try {
    const text = await file.text();
    const imported = parseImportedFrames(text);
    const byId = new Map(state.customFrames.map((frame) => [frame.id, frame]));
    for (const frame of imported) byId.set(frame.id, frame);
    state.customFrames = [...byId.values()];
    saveCustomFrames(state.customFrames);
    state.notice = `已匯入 ${imported.length} 筆自訂車架。`;
  } catch (error) {
    state.notice = error instanceof Error ? error.message : "匯入失敗。";
  }
  render();
}

function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function registerInstallPrompt(): void {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.installPrompt = event as BeforeInstallPromptEvent;
    render();
  });
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}
