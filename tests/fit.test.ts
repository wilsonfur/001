import assert from "node:assert/strict";
import test from "node:test";
import { BUILTIN_MODELS } from "../src/data/catalog.ts";
import {
  calculateModel,
  idealFrameRange,
  pickBestIndex,
} from "../src/lib/fit.ts";

const sl8Preset = {
  targetHX: 430,
  targetHY: 590,
  saddleHeight: 670,
  targetSB: 50,
  baseKoubi: 610,
  saddleNose: 118,
};

test("SL8 49 defaults stay close to the measured baseline", () => {
  const sl8 = BUILTIN_MODELS.find((m) => m.id === "sl8");
  assert.ok(sl8);
  const rows = calculateModel(
    sl8,
    { stemLen: 80, stemAngle: -10, spacers: 40, integratedOffset: false },
    sl8Preset,
  );
  const size49 = rows.find((r) => r.size === "49");
  assert.ok(size49);
  assert.equal(Math.round(size49.actualHX), 435);
  assert.equal(Math.round(size49.actualHY), 582);
  assert.equal(Math.round(size49.naturalSB), 50);
  assert.equal(size49.fitLabel, "勉強可微調");
  assert.equal(pickBestIndex(rows, sl8.maxSpacers), rows.findIndex((r) => r.size === "49"));
});

test("integrated barstem calibration adds 14 mm of HY", () => {
  const sl8 = BUILTIN_MODELS.find((m) => m.id === "sl8");
  assert.ok(sl8);
  const base = calculateModel(
    sl8,
    { stemLen: 80, stemAngle: -10, spacers: 40, integratedOffset: false },
    sl8Preset,
  ).find((r) => r.size === "49");
  const lifted = calculateModel(
    sl8,
    { stemLen: 80, stemAngle: -10, spacers: 40, integratedOffset: true },
    sl8Preset,
  ).find((r) => r.size === "49");
  assert.ok(base && lifted);
  assert.equal(Math.round(lifted.actualHY - base.actualHY), 14);
  assert.equal(Math.round(lifted.actualHX), Math.round(base.actualHX));
});

test("177 cm rider example recommends SL8 54 on stock cockpit", () => {
  const sl8 = BUILTIN_MODELS.find((m) => m.id === "sl8");
  assert.ok(sl8);
  const rows = calculateModel(
    sl8,
    { stemLen: 80, stemAngle: -10, spacers: 40, integratedOffset: false },
    {
      targetHX: 465,
      targetHY: 605,
      saddleHeight: 740,
      targetSB: 60,
      baseKoubi: 655,
      saddleNose: 125,
    },
  );
  const best = rows[pickBestIndex(rows, sl8.maxSpacers)];
  assert.equal(best.size, "54");
  assert.equal(best.fitLabel, "可直接對齊");
});

test("ideal frame range uses the validated 90 mm / -6° / 25 mm spacer model", () => {
  const range = idealFrameRange(430, 590);
  assert.equal(range.idealStack, 528);
  assert.equal(range.idealReach, 356);
});

test("library contains every verified model and size from the starting design", () => {
  assert.deepEqual(
    BUILTIN_MODELS.map((m) => [m.id, m.sizes.map((s) => s.size)]),
    [
      ["elara", ["49", "52", "54", "56", "58", "61"]],
      ["ostro3", ["47", "52", "54", "56", "58", "61"]],
      ["sl8", ["44", "49", "52", "54", "56", "58", "61"]],
      ["cometa", ["XXS", "XS", "S", "M", "L", "XL"]],
      ["rsx", ["XS", "S", "M", "L", "XL"]],
    ],
  );
});
