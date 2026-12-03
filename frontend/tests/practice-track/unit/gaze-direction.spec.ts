import { expect, test } from "@playwright/test";
import {
  DIRECTIONS, calibrateDirections, classifyDirection, inputFromFrame, smoothLabels,
  type Direction, type DirectionLabel,
} from "../../../src/features/practice-track/video/gaze/direction";
import type { GazeSignals } from "../../../src/features/practice-track/video/gaze/signals";
import {
  DESK_PROMPT, directionAggregate, directionTrials, evaluateDirectionRun, runsVerdict, signalMedians, trialLabels, type Trial, type TrialData,
} from "../../../src/features/practice-track/video/gaze/directionLab";

// 시선 방향(C1) 판정 테스트. 입력은 고개 각도(도)와 눈 방향 점수다(signals.ts). 실제 웹캠 정확도는 실험실에서 사람이 잰다.

const sig = (o: Partial<GazeSignals> = {}): GazeSignals => ({ yaw: 2, pitch: -8, eyeH: 0.02, eyeV: 0.05, blink: 0.1, ...o });
const calib = (points: Record<Direction, Partial<GazeSignals>>) =>
  calibrateDirections(Object.fromEntries(DIRECTIONS.map((d) => [d, Array.from({ length: 10 }, () => sig(points[d]))])) as Record<Direction, GazeSignals[]>);

/** 평소처럼 고개와 눈을 같이 움직인 사람. 행렬 규약상 왼쪽 고개가 +yaw로 나오는 경우(부호는 기준 잡기가 정한다).
 *  아래는 책상 위 대본: 눈꺼풀이 내려가 감김 점수가 오르고 고개도 숙인다(2026-12-04 실측: 감김 0.44~0.56) */
const NATURAL: Record<Direction, Partial<GazeSignals>> = {
  center: {},
  down: { pitch: -22, blink: 0.55 },
  left: { yaw: 14, eyeH: -0.2 },
  right: { yaw: -10, eyeH: 0.25 },
};

test("natural calibration is ok and labels each calibrated look", () => {
  const cal = calib(NATURAL);
  expect(cal.quality).toEqual({ ok: true });
  for (const d of DIRECTIONS) expect(classifyDirection(sig(NATURAL[d]), cal)).toEqual({ label: d });
});

test("head alone or eyes alone past half way is enough; small moves stay center", () => {
  const cal = calib(NATURAL);
  expect(classifyDirection(sig({ yaw: 9 }), cal)).toEqual({ label: "left" }); // 고개만 왼쪽으로 7도(기준 12도의 절반 넘음)
  expect(classifyDirection(sig({ eyeH: 0.2 }), cal)).toEqual({ label: "right" }); // 눈만 오른쪽(기준 0.23의 절반 넘음)
  expect(classifyDirection(sig({ blink: 0.4 }), cal)).toEqual({ label: "down" }); // 눈꺼풀만 내려감(책상 읽기)
  expect(classifyDirection(sig({ pitch: -21 }), cal)).toEqual({ label: "down" }); // 고개만 13도 숙임
  expect(classifyDirection(sig({ yaw: 5, eyeH: -0.05 }), cal)).toEqual({ label: "center" });
  expect(classifyDirection(sig({ pitch: -4, eyeV: -0.2 }), cal)).toEqual({ label: "center" }); // 위는 정면으로 본다
});

test("posture sinking a few degrees after calibration is still center, also while looking to the side", () => {
  // 2026-12-04 실측: 기준 잡기 뒤 고개가 4~9도 가라앉았고, 작은 숙임 문턱은 정면·오른쪽을 '아래'로 만들었다
  const cal = calib(NATURAL);
  expect(classifyDirection(sig({ pitch: -17 }), cal)).toEqual({ label: "center" });
  expect(classifyDirection(sig({ pitch: -17, yaw: -10, eyeH: 0.25 }), cal)).toEqual({ label: "right" });
});

test("the bottom of the screen is still the screen: no lowered lids, small bow → center", () => {
  const cal = calib(NATURAL);
  expect(classifyDirection(sig({ pitch: -13, eyeV: -0.2, blink: 0.12 }), cal)).toEqual({ label: "center" });
});

test("eyes-only calibration (head still) still works through the eye scores", () => {
  const cal = calib({ center: {}, down: { blink: 0.45 }, left: { eyeH: -0.3 }, right: { eyeH: 0.3 } });
  expect(cal.quality).toEqual({ ok: true });
  expect(cal.channels.left.map((c) => c.key)).toEqual(["eyeH"]);
  expect(classifyDirection(sig({ eyeH: -0.2 }), cal)).toEqual({ label: "left" });
  // 기준 잡기 때 고개를 안 돌렸으니 고개만 돌린 것은 문턱이 없어 정면이다(눈 점수가 움직이지 않으면)
  expect(classifyDirection(sig({ yaw: 20 }), cal)).toEqual({ label: "center" });
});

test("when calibration eye moves are tiny, the eye threshold falls back to the default instead of hair-trigger", () => {
  const cal = calib({ center: {}, down: { pitch: -18, eyeV: 0.06 }, left: { yaw: 14, eyeH: -0.03 }, right: { yaw: -10, eyeH: 0.03 } });
  expect(cal.quality).toEqual({ ok: true });
  expect(cal.channels.left.find((c) => c.key === "eyeH")!.threshold).toBe(0.3);
  expect(classifyDirection(sig({ eyeH: -0.1 }), cal)).toEqual({ label: "center" });
  expect(classifyDirection(sig({ eyeH: -0.4 }), cal)).toEqual({ label: "left" });
});

test("fully closed eyes: unknown(blink) unless the head is bowed; a one-sample blink is smoothed away", () => {
  const cal = calib(NATURAL);
  expect(classifyDirection(sig({ blink: 0.9 }), cal)).toEqual({ label: "unknown", reason: "blink" });
  expect(classifyDirection(sig({ blink: 0.9, pitch: -22 }), cal)).toEqual({ label: "down" });
  expect(classifyDirection(sig({ blink: 0.5 }), cal)).toEqual({ label: "down" }); // 반쯤 내려간 눈꺼풀은 책상 읽기
  const seq = [0, 1, 2, 3, 4].map((i) => ({ t: i * 250,
    label: (i === 2 ? { label: "unknown", reason: "blink" } : { label: "center" }) as DirectionLabel }));
  expect(smoothLabels(seq).map((l) => l.label)).toEqual(["center", "center", "center", "center", "center"]);
});

test("missing face or missing signals are unknown with their reasons", () => {
  const cal = calib(NATURAL);
  expect(classifyDirection(inputFromFrame({ points: null, signals: sig() }), cal)).toEqual({ label: "unknown", reason: "no_face" });
  expect(classifyDirection(inputFromFrame({ points: [{ x: 0.5, y: 0.5 }], signals: null }), cal)).toEqual({ label: "unknown", reason: "no_signals" });
  expect(classifyDirection(inputFromFrame({ points: [{ x: 0.5, y: 0.5 }], signals: sig() }), cal)).toEqual({ label: "center" });
});

test("a user who stared at the center during calibration fails with not_separated", () => {
  const cal = calib({ center: {}, down: {}, left: {}, right: {} });
  expect(cal.quality).toMatchObject({ ok: false, reason: "not_separated" });
});

test("left and right head turns in the same direction fail with axes_inconsistent", () => {
  const cal = calib({ ...NATURAL, right: { yaw: 12, eyeH: 0.25 } });
  expect(cal.quality).toEqual({ ok: false, reason: "axes_inconsistent" });
});

test("a target with fewer than 8 valid samples fails with insufficient_samples", () => {
  const s = Object.fromEntries(DIRECTIONS.map((d) => [d, Array.from({ length: 10 }, () => sig(NATURAL[d]))])) as Record<Direction, GazeSignals[]>;
  s.down = s.down.slice(0, 7);
  expect(calibrateDirections(s).quality).toEqual({ ok: false, reason: "insufficient_samples", direction: "down" });
});

test("smoothing keeps a sustained change", () => {
  const seq = Array.from({ length: 8 }, (_, i) => ({ t: i * 250, label: { label: i < 4 ? "center" : "down" } as DirectionLabel }));
  expect(smoothLabels(seq).slice(-3).map((l) => l.label)).toEqual(["down", "down", "down"]);
});

test("per-fixation medians keep only the five numbers and count the usable frames", () => {
  expect(signalMedians([sig({ yaw: 1 }), { invalid: "no_face" }, sig({ yaw: 3 }), sig({ yaw: 2 })]))
    .toEqual({ n: 3, yaw: 2, pitch: -8, eyeH: 0.02, eyeV: 0.05, blink: 0.1 });
  expect(signalMedians([{ invalid: "no_face" }])).toEqual({ n: 0 });
});

test.describe("direction lab", () => {
  /** 시행마다 라벨 6개. 라벨 하나마다 pick(trial)을 새로 부른다(기본은 기대한 방향만 내는 완벽한 사용자) */
  const labelsFor = (trials: Trial[], pick: (t: Trial) => DirectionLabel = (t) => ({ label: t.expected })): TrialData[] =>
    trials.map((trial) => ({ trial, labels: Array.from({ length: 6 }, () => pick(trial)) }));

  test("trials: 3 per direction (no up, no eyes-only) + one script trial last; seed changes order only", () => {
    const a = directionTrials(1), b = directionTrials(2);
    expect(a).toHaveLength(13);
    for (const d of DIRECTIONS) expect(a.filter((t) => t.condition === "natural" && t.expected === d)).toHaveLength(3);
    expect(a[12]).toMatchObject({ condition: "script", expected: "down", pose: "down", collectMs: 5000 });
    // 아래 시행은 화면 밖 책상이다(화면 아래쪽 점은 화면 안이라 정면)
    expect(a.filter((t) => t.expected === "down" && t.condition === "natural").every((t) => t.y > 1 && t.prompt === DESK_PROMPT)).toBe(true);
    expect(a.map((t) => t.id)).not.toEqual(b.map((t) => t.id));
    expect([...a].sort((x, y) => x.id.localeCompare(y.id))).toEqual([...b].sort((x, y) => x.id.localeCompare(y.id)));
  });

  test("a perfect user passes", () => {
    const r = evaluateDirectionRun(labelsFor(directionTrials(1)));
    expect(r.verdict).toBe("pass");
    expect(r.failed).toEqual([]);
    expect(r.accuracy.down).toBe(1);
  });

  test("looking at the center during down trials fails on down", () => {
    const r = evaluateDirectionRun(labelsFor(directionTrials(1), (t) => ({ label: t.expected === "down" ? "center" : t.expected })));
    expect(r.accuracy.down).toBe(0);
    expect(r.failed).toContain("down");
  });

  test("unknown labels count against accuracy and fail the run above 15%", () => {
    let n = 0;
    const r = evaluateDirectionRun(labelsFor(directionTrials(1),
      (t) => (n++ % 5 === 0 ? { label: "unknown", reason: "no_signals" } : { label: t.expected })));
    expect(r.unknownRate).toBeCloseTo(0.2, 1);
    expect(r.failed).toContain("unknown");
    expect(r.unknownReasons.no_signals).toBeGreaterThan(0);
  });

  test("center looks labeled down are reported as centerAsDown", () => {
    const r = evaluateDirectionRun(labelsFor(directionTrials(1), (t) => ({ label: t.expected === "center" ? "down" : t.expected })));
    expect(r.centerAsDown).toBe(1);
    expect(r.failed).toEqual(expect.arrayContaining(["center", "centerAsDown"]));
  });

  test("aggregate has only numbers and strings and no signal names", () => {
    const out = directionAggregate(evaluateDirectionRun(labelsFor(directionTrials(1))));
    for (const [k, v] of Object.entries(out)) {
      expect(["number", "string"].includes(typeof v) || v === null).toBe(true);
      expect(k).not.toMatch(/\b(yaw|pitch|eyeH|eyeV|points|landmark)\b/);
    }
    expect(out["verdict"]).toBe("pass");
    expect(out["acc.down"]).toBe(1);
    expect(Object.keys(out).some((k) => /\bup\b/.test(k))).toBe(false);
  });

  test("tracking failures survive smoothing: scattered no_face samples fail the run on unknown", () => {
    const data = directionTrials(1).map((trial) => ({ trial, labels: trialLabels(Array.from({ length: 5 }, (_, i) => ({ t: i * 250,
      label: (i === 2 ? { label: "unknown", reason: "no_face" } : { label: trial.expected }) as DirectionLabel }))) }));
    const r = evaluateDirectionRun(data);
    expect(r.unknownRate).toBeCloseTo(0.2, 2);
    expect(r.failed).toContain("unknown");
  });

  test("trialLabels still smooths away a one-sample blink", () => {
    const seq = [0, 1, 2, 3, 4].map((i) => ({ t: i * 250,
      label: (i === 2 ? { label: "unknown", reason: "blink" } : { label: "down" }) as DirectionLabel }));
    expect(trialLabels(seq).map((l) => l.label)).toEqual(["down", "down", "down", "down", "down"]);
  });

  test("script trial unknown reasons are reported separately", () => {
    const r = evaluateDirectionRun(labelsFor(directionTrials(1),
      (t) => (t.condition === "script" ? { label: "unknown", reason: "no_face" } : { label: t.expected })));
    expect(r.script.reasons.no_face).toBe(6);
    expect(directionAggregate(r)["script.unknown.no_face"]).toBe(6);
    expect(r.unknownReasons.no_face).toBeUndefined(); // 대본 시행은 통과 판정 지표와 섞지 않는다
  });

  test("runsVerdict needs two passes out of three", () => {
    expect(runsVerdict(["pass"])).toBe("pending");
    expect(runsVerdict(["pass", "fail", "pass"])).toBe("pass");
    expect(runsVerdict(["fail", "pass", "fail"])).toBe("fail");
    expect(runsVerdict(["pass", "pass"])).toBe("pass");
  });
});
