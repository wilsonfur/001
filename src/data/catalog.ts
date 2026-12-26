export interface SizeGeo {
  size: string;
  stack: number;
  reach: number;
  hta: number;
  sta: number;
}

export interface BikeModel {
  id: string;
  name: string;
  defaultStem: number;
  defaultAngle: number;
  defaultSpacers: number;
  maxSpacers: number;
  clampHalf: number;
  barReach: number;
  note: string;
  sizes: SizeGeo[];
  custom?: boolean;
}

export interface Preset {
  id: string;
  label: string;
  hx: string;
  hy: string;
  sh: string;
  sb: string;
  koubi: string;
  saddle: string;
}

export const BUILTIN_MODELS: BikeModel[] = [
  {
    id: "elara",
    name: "Factor Elara（2026）",
    defaultStem: 80,
    defaultAngle: -6,
    defaultSpacers: 35,
    maxSpacers: 40,
    clampHalf: 19.5,
    barReach: 80,
    note: "原廠配 Black Inc AB07 一體把（-6°、夾座 39 mm、把手 Reach 80 mm）；原廠墊片上限 40 mm。",
    sizes: [
      { size: "49", stack: 515, reach: 382, hta: 71.3, sta: 75.0 },
      { size: "52", stack: 535, reach: 390, hta: 71.3, sta: 74.5 },
      { size: "54", stack: 555, reach: 399, hta: 72.2, sta: 74.5 },
      { size: "56", stack: 580, reach: 407, hta: 72.3, sta: 74.5 },
      { size: "58", stack: 605, reach: 417, hta: 72.3, sta: 74.0 },
      { size: "61", stack: 625, reach: 427, hta: 72.5, sta: 74.0 },
    ],
  },
  {
    id: "ostro3",
    name: "Factor OSTRO VAM Gen 03",
    defaultStem: 80,
    defaultAngle: -11,
    defaultSpacers: 35,
    maxSpacers: 40,
    clampHalf: 19.5,
    barReach: 80,
    note: "原廠整合式座艙角度為 -11°，座管角 75.5°–76.5° 偏陡、Reach 較長。",
    sizes: [
      { size: "47", stack: 513, reach: 390, hta: 72.5, sta: 76.5 },
      { size: "52", stack: 533, reach: 396, hta: 73.5, sta: 76.0 },
      { size: "54", stack: 552, reach: 404, hta: 73.5, sta: 76.0 },
      { size: "56", stack: 575, reach: 412, hta: 73.5, sta: 76.0 },
      { size: "58", stack: 597, reach: 421, hta: 73.5, sta: 75.5 },
      { size: "61", stack: 605, reach: 435, hta: 73.5, sta: 75.5 },
    ],
  },
  {
    id: "sl8",
    name: "Specialized Tarmac SL8",
    defaultStem: 80,
    defaultAngle: -10,
    defaultSpacers: 40,
    maxSpacers: 43.5,
    clampHalf: 20,
    barReach: 75,
    note: "官方尺寸為 44、49、52、54、56、58、61；原廠墊片上限 35 mm（加頭碗上蓋約 43.5 mm）。",
    sizes: [
      { size: "44", stack: 501, reach: 366, hta: 70.5, sta: 75.5 },
      { size: "49", stack: 514, reach: 375, hta: 71.75, sta: 75.5 },
      { size: "52", stack: 527, reach: 380, hta: 72.5, sta: 74.0 },
      { size: "54", stack: 544, reach: 384, hta: 73.0, sta: 74.0 },
      { size: "56", stack: 565, reach: 395, hta: 73.5, sta: 73.5 },
      { size: "58", stack: 591, reach: 402, hta: 73.5, sta: 73.5 },
      { size: "61", stack: 612, reach: 408, hta: 74.0, sta: 73.0 },
    ],
  },
  {
    id: "cometa",
    name: "HASA Cometa（2026）",
    defaultStem: 90,
    defaultAngle: -6,
    defaultSpacers: 35,
    maxSpacers: 40,
    clampHalf: 20,
    barReach: 80,
    note: "競賽取向幾何，配 BOREAS SLR 一體把；頭管偏低、座管角 73°–75.5°。",
    sizes: [
      { size: "XXS", stack: 497, reach: 365, hta: 72.0, sta: 75.5 },
      { size: "XS", stack: 507, reach: 372, hta: 72.0, sta: 75.0 },
      { size: "S", stack: 517, reach: 379, hta: 72.5, sta: 74.8 },
      { size: "M", stack: 527, reach: 383, hta: 73.0, sta: 74.4 },
      { size: "L", stack: 540, reach: 387, hta: 73.5, sta: 74.0 },
      { size: "XL", stack: 565, reach: 398, hta: 73.5, sta: 73.8 },
    ],
  },
  {
    id: "rsx",
    name: "HASA RSX（2022）",
    defaultStem: 90,
    defaultAngle: -6,
    defaultSpacers: 35,
    maxSpacers: 40,
    clampHalf: 20,
    barReach: 80,
    note: "較舒適的長途幾何，全尺寸座管角 73.5°，同尺寸 Stack 明顯高於 Cometa。",
    sizes: [
      { size: "XS", stack: 521.2, reach: 360.7, hta: 71.2, sta: 73.5 },
      { size: "S", stack: 536.6, reach: 368.7, hta: 71.5, sta: 73.5 },
      { size: "M", stack: 564.3, reach: 381.0, hta: 72.0, sta: 73.5 },
      { size: "L", stack: 577.4, reach: 399.0, hta: 72.0, sta: 73.5 },
      { size: "XL", stack: 596.4, reach: 408.4, hta: 72.0, sta: 73.5 },
    ],
  },
];

export const PRESETS: Preset[] = [
  {
    id: "sl8_ref",
    label: "SL8 49 實測基準",
    hx: "430",
    hy: "590",
    sh: "670",
    sb: "50",
    koubi: "610",
    saddle: "118",
  },
  {
    id: "endurance",
    label: "耐力高短目標",
    hx: "425",
    hy: "635",
    sh: "675",
    sb: "50",
    koubi: "605",
    saddle: "118",
  },
  {
    id: "tall_rider",
    label: "177cm 騎士範例",
    hx: "465",
    hy: "605",
    sh: "740",
    sb: "60",
    koubi: "655",
    saddle: "125",
  },
];

export const STEM_OPTIONS = [70, 80, 90, 100, 110, 120, 130];
export const ANGLE_OPTIONS = [-17, -12, -11, -10, -8, -6, 0, 6];
export const CRANK_OPTIONS = [160, 165, 167.5, 170, 172.5, 175];
export const BAR_REACH_OPTIONS = [70, 75, 80, 85];
export const BAR_WIDTH_OPTIONS = [360, 380, 400, 420, 440];

export const SADDLE_PRESETS = [
  { value: "118", label: "Novus Boost Evo 短鼻（中心到鞍鼻約 118 mm）" },
  { value: "125", label: "標準公路坐墊（中心到鞍鼻約 125 mm）" },
  { value: "135", label: "長鼻坐墊（中心到鞍鼻約 135 mm）" },
  { value: "custom", label: "自訂中心到鞍鼻距離" },
];
