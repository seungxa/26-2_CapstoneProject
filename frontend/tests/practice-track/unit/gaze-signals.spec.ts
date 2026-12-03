import { expect, test } from "@playwright/test";
import { gazeSignals } from "../../../src/features/practice-track/video/gaze/signals";

// MediaPipe 결과(눈 방향 점수 + 고개 변환 행렬) → 시선 신호. Left·Right는 피사체 기준(원본 프레임을 넣을 때)

const shapes = (s: Record<string, number>) => Object.entries(s).map(([categoryName, score]) => ({ categoryName, score }));
/** 열 우선(column-major) 4×4: y축 회전 yaw, x축 회전 pitch(라디안), 이동 (0, 0, -50) */
function matrix(yaw: number, pitch: number): number[] {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // R = Ry(yaw) · Rx(pitch), 행 우선으로 쓴 뒤 열 우선으로 펼친다
  const r = [[cy, sy * sp, sy * cp], [0, cp, -sp], [-sy, cy * sp, cy * cp]];
  return [r[0][0], r[1][0], r[2][0], 0, r[0][1], r[1][1], r[2][1], 0, r[0][2], r[1][2], r[2][2], 0, 0, 0, -50, 1];
}

test("eye scores: looking to the subject's left is negative, down is positive, blink is the average", () => {
  const s = gazeSignals(shapes({ eyeLookOutLeft: 0.6, eyeLookInRight: 0.4, eyeLookDownLeft: 0.3, eyeLookDownRight: 0.5,
    eyeLookUpLeft: 0.1, eyeLookUpRight: 0.1, eyeBlinkLeft: 0.2, eyeBlinkRight: 0.4 }), matrix(0, 0))!;
  expect(s.eyeH).toBeCloseTo(-0.5);
  expect(s.eyeV).toBeCloseTo(0.3);
  expect(s.blink).toBeCloseTo(0.3);
  expect(s.yaw).toBeCloseTo(0);
  expect(s.pitch).toBeCloseTo(0);
});

test("head angles in degrees change with yaw and pitch, each on its own axis", () => {
  const base = gazeSignals(shapes({}), matrix(0, 0))!;
  const turned = gazeSignals(shapes({}), matrix(0.3, 0))!;
  const tilted = gazeSignals(shapes({}), matrix(0, 0.2))!;
  expect(Math.abs(turned.yaw - base.yaw)).toBeCloseTo((0.3 * 180) / Math.PI, 1);
  expect(Math.abs(turned.pitch - base.pitch)).toBeLessThan(0.5);
  expect(Math.abs(tilted.pitch - base.pitch)).toBeCloseTo((0.2 * 180) / Math.PI, 1);
  expect(Math.abs(tilted.yaw - base.yaw)).toBeLessThan(0.5);
});

test("missing or broken outputs give no signals", () => {
  expect(gazeSignals(undefined, matrix(0, 0))).toBeNull();
  expect(gazeSignals(shapes({}), undefined)).toBeNull();
  expect(gazeSignals(shapes({}), [1, 2, 3])).toBeNull();
  expect(gazeSignals(shapes({ eyeBlinkLeft: NaN }), matrix(0, 0))).toBeNull();
});
