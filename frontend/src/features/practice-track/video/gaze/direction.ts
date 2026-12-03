/** 시선 방향(C1): 면접 전 짧은 기준 잡기로 그 사람의 '정면'과 방향별 변화를 재고, 이후 표본을 정면·아래·왼쪽·오른쪽 중
 *  하나로 판정한다. 회고에 필요한 만큼만 본다: 화면을 보는지, 아래(대본·키보드)를 보는지, 옆으로 돌렸는지.
 *  '위'와 '고개를 고정하고 눈만 굴리기'는 웹캠으로 구분하기 어려워 다루지 않는다(위를 보면 정면으로 나온다).
 *  입력은 MediaPipe의 고개 각도와 눈 방향 점수(signals.ts)다. 고개와 눈을 한 값으로 섞지 않고 각자 문턱을 둔다:
 *  섞는 계수는 기기마다 달라서 맞출 수 없었다. 신호는 계산 후 버린다. 기준값은 constants.ts의 DIRECTION 한곳에 둔다. */
import { DIRECTION, MIN_VALID } from "./constants";
import type { Pose } from "./calibration";
import type { Frame } from "./sampler";
import type { GazeSignals } from "./signals";
import { median } from "../stats";

export type Direction = "center" | "down" | "left" | "right";
export const DIRECTIONS: readonly Direction[] = ["center", "down", "left", "right"];
export type Edge = Exclude<Direction, "center">;
export const EDGES: readonly Edge[] = ["down", "left", "right"];
export type InputInvalid = "no_face" | "no_signals";
export type UnknownReason = InputInvalid | "blink";
export type DirectionLabel = { label: Direction } | { label: "unknown"; reason: UnknownReason };

/** 한 프레임의 판정 입력: 신호, 또는 쓸 수 없는 이유 */
export type GazeInput = GazeSignals | { invalid: InputInvalid };
export const isSignals = (x: GazeInput): x is GazeSignals => !("invalid" in x);
export function inputFromFrame(f: Pick<Frame, "points" | "signals">): GazeInput {
  if (!f.points) return { invalid: "no_face" };
  return f.signals ?? { invalid: "no_signals" };
}

/** 기준 잡기 점(뷰포트 비율). 이 순서로 보여 준다 */
export type CalibrationTarget = { direction: Direction; x: number; y: number };
export const CALIBRATION_TARGETS: readonly CalibrationTarget[] = [
  { direction: "center", x: 0.5, y: 0.5 },
  { direction: "down", x: 0.5, y: 0.94 },
  { direction: "left", x: 0.06, y: 0.5 },
  { direction: "right", x: 0.94, y: 0.5 },
];

/** 점마다 안내하는 자세. 사람에게는 '편하게'라고만 말하고, e2e 가짜 검출기만 이 값(data-gaze-pose)을 읽어 고개를 돌린다 */
export const NATURAL_POSE: Record<Direction, Pose> = { center: "forward", down: "down", left: "left", right: "right" };

/** 방향 하나를 재는 신호 하나: key가 정면 기준에서 sign 쪽으로 threshold 넘게 가면 그 방향 */
export type Channel = { key: keyof GazeSignals; sign: 1 | -1; threshold: number };
/** 방향마다 고개는 각도 하나, 눈은 점수 하나. 눈 점수는 뜻이 정해져 있어(피사체 기준 좌우·아래) 부호를 미리 안다 */
const HEAD_KEY: Record<Edge, keyof GazeSignals> = { down: "pitch", left: "yaw", right: "yaw" };
const EYE: Record<Edge, { key: keyof GazeSignals; sign: 1 | -1 }> = { down: { key: "eyeV", sign: 1 }, left: { key: "eyeH", sign: -1 }, right: { key: "eyeH", sign: 1 } };
const KEYS: readonly (keyof GazeSignals)[] = ["yaw", "pitch", "eyeH", "eyeV", "blink"];

export type CalibrationFailure = "insufficient_samples" | "not_separated" | "axes_inconsistent";
export type DirectionCalibration = {
  /** 가운데 점의 신호 중앙값 */
  center: GazeSignals;
  /** 방향마다 고개(기준 잡기 때 고개를 충분히 돌렸을 때만)와 눈 문턱 */
  channels: Record<Edge, { head: Channel | null; eye: Channel }>;
  quality: { ok: true } | { ok: false; reason: CalibrationFailure; direction?: Direction };
};

const medians = (xs: GazeSignals[]): GazeSignals =>
  Object.fromEntries(KEYS.map((k) => [k, xs.length ? median(xs.map((x) => x[k])) : NaN])) as GazeSignals;

export function calibrateDirections(samples: Record<Direction, GazeSignals[]>): DirectionCalibration {
  const D = DIRECTION;
  const mid = Object.fromEntries(DIRECTIONS.map((d) => [d, medians(samples[d] ?? [])])) as Record<Direction, GazeSignals>;
  const center = mid.center;
  const separated = {} as Record<Edge, boolean>;
  const channels = Object.fromEntries(EDGES.map((e) => {
    const key = HEAD_KEY[e], dh = mid[e][key] - center[key];
    const head: Channel | null = Math.abs(dh) >= D.headMinDeg
      ? { key, sign: dh > 0 ? 1 : -1, threshold: Math.max(D.hitFraction * Math.abs(dh), D.headHitMinDeg) } : null;
    const { key: ek, sign } = EYE[e], de = (mid[e][ek] - center[ek]) * sign;
    const eye: Channel = { key: ek, sign, threshold: de >= D.eyeSeparated ? Math.max(D.hitFraction * de, D.eyeMin) : D.eyeDefault };
    separated[e] = head !== null || de >= D.eyeSeparated;
    return [e, { head, eye }];
  })) as DirectionCalibration["channels"];
  const result = (quality: DirectionCalibration["quality"]): DirectionCalibration => ({ center, channels, quality });

  const short = DIRECTIONS.find((d) => (samples[d] ?? []).length < MIN_VALID);
  if (short) return result({ ok: false, reason: "insufficient_samples", direction: short });
  const close = EDGES.find((e) => !separated[e]);
  if (close) return result({ ok: false, reason: "not_separated", direction: close });
  const { left, right } = channels;
  if (left.head && right.head && left.head.sign === right.head.sign) return result({ ok: false, reason: "axes_inconsistent" });
  return result({ ok: true });
}

/** 방향마다 문턱 대비 얼마나 갔는지(1 이상이면 그 방향). 고개와 눈 중 큰 쪽 */
export function directionProgress(x: GazeSignals, cal: DirectionCalibration): Record<Edge, number> {
  const go = (c: Channel | null) => (c ? ((x[c.key] - cal.center[c.key]) * c.sign) / c.threshold : -Infinity);
  return Object.fromEntries(EDGES.map((e) => [e, Math.max(go(cal.channels[e].head), go(cal.channels[e].eye))])) as Record<Edge, number>;
}

export function classifyDirection(x: GazeInput, cal: DirectionCalibration): DirectionLabel {
  if (!isSignals(x)) return { label: "unknown", reason: x.invalid };
  const p = directionProgress(x, cal);
  const best = EDGES.reduce((a, e) => (p[e] > p[a] ? e : a));
  const label: Direction = p[best] >= 1 ? best : "center";
  // 눈을 감으면 눈 점수를 믿을 수 없다: 아래(대본 읽기)로 설명되면 아래, 아니면 눈 감김
  if (x.blink - cal.center.blink >= DIRECTION.blinkRise) {
    return label === "down" ? { label } : { label: "unknown", reason: "blink" };
  }
  return { label };
}

const keyOf = (l: DirectionLabel) => l.label;

/** 최근 windowMs 안(현재 표본 포함)의 다수결. 동점이면 현재 표본의 라벨을 쓴다 */
export function smoothLabels(seq: { t: number; label: DirectionLabel }[], windowMs: number = DIRECTION.smoothMs): DirectionLabel[] {
  return seq.map((cur) => {
    const win = seq.filter((s) => s.t <= cur.t && s.t > cur.t - windowMs);
    const counts = new Map<string, number>();
    for (const s of win) counts.set(keyOf(s.label), (counts.get(keyOf(s.label)) ?? 0) + 1);
    const own = keyOf(cur.label), top = Math.max(...counts.values());
    const winner = counts.get(own) === top ? own : [...counts.entries()].find(([, n]) => n === top)![0];
    if (winner !== "unknown") return { label: winner as Direction };
    if (cur.label.label === "unknown") return cur.label;
    const reasons = new Map<UnknownReason, number>();
    for (const s of win) if (s.label.label === "unknown") reasons.set(s.label.reason, (reasons.get(s.label.reason) ?? 0) + 1);
    const reason = [...reasons.entries()].sort((a, b) => b[1] - a[1])[0][0];
    return { label: "unknown", reason };
  });
}
