/** 시선 분석(G)의 잠정 기준값. 실제 웹캠 측정 전에는 맞는지 모르므로 한곳에 모아 두고 0단계 시험 뒤 조정한다
 *  (설계: docs/superpowers/specs/2026-11-01-g-gaze-calibration-design.md 5·7·8·10·13절). */

/** 표본 주기 후보(초당 횟수). 4는 기존 D 주기이고 10·15는 측정으로 고를 후보다 */
export const RATES = [4, 10, 15] as const;
export type Rate = (typeof RATES)[number];

/** 적응 정책: 하나라도 넘으면 한 단계 내리고, 이만큼 괜찮으면 한 단계 올린다 */
export const RATE_POLICY = { busyPct: 25, longTasks: 2, lagP95: 50, healthyMs: 10_000, windowMs: 10_000 };

/** 특징 유효성: 눈 점이 프레임 안 여유, 두 눈 홍채 위치 차이(눈 폭 단위) 최대 */
export const EYE_MARGIN = 0.01;
export const EYE_GAP_MAX = 0.2;
/** 눈 뜬 정도가 기준(렌즈 응시 때)의 이 비율보다 작으면 감은 것으로 본다 */
export const OPEN_MIN_RATIO = 0.5;
/** 보정 때보다 얼굴 크기가 이만큼 넘게 바뀌거나, 위치가 프레임의 이만큼 넘게 옮겨 가면 자세가 바뀐 것으로 본다 */
export const SCALE_TOL = 0.15;
export const POS_TOL = 0.1;
/** 고개 방향 보정 범위의 여유(범위 폭에 대한 비율) */
export const HEAD_RANGE_MARGIN = 0.1;

/** 응시 하나: 점이 나타난 뒤 버리는 시간, 모으는 시간(ms), 최소 유효 표본 수 */
export const SETTLE_MS = 700;
export const COLLECT_MS = 1000;
export const POSE_SETTLE_MS = 1000;
export const POSE_COLLECT_MS = 2000;
export const LENS_COLLECT_MS = 1500;
export const MIN_VALID = 8;
export const MAX_RETRY = 2;

/** G2 회귀: 릿지 λ 후보, 2차 모델을 고르려면 필요한 개선 비율 */
export const LAMBDAS = [0.01, 0.1, 1, 10];
export const M2_GAIN = 0.15;

/** G1 렌즈 분류기 */
export const LENS = { l2: 1.0, hiMin: 0.8, loMax: 0.2, topFalseRate: 0.05, missRate: 0.05, oodPercentile: 0.99, maxIter: 25 };

/** 0단계 판정 기준(스펙 13절). 통과는 1단계로 갈 근거일 뿐 제품의 정확도 보장이 아니다 */
export const FEASIBILITY = {
  h1: { aucPass: 0.85, aucFail: 0.75, lensPass: 0.6, lensTurnedPass: 0.4, lensFail: 0.3, topFalsePass: 0.1, topFalseFail: 0.2 },
  h2: { e50Pass: 0.08, e80Pass: 0.12, e50Fail: 0.15, validPass: 0.8, validFail: 0.6, turnedRatio: 1.5, repeatSpread: 0.3 },
  panel: { heights: [32, 120, 240], hitPass: 0.8, falseQuestionMax: 0.1, hitFail: 0.6 },
  distance: { e50Ratio: 1.5, gatedPass: 0.8, e50FailRatio: 2, gatedFail: 0.5 },
  rate: { achievedMin: 0.9, detectShare: 1 / 3, lagP95: 50, longTasks: 2 },
  /** G2 품질 등급(스펙 7절) */
  grade: { offE50: 0.15, offValid: 0.6, lowE50: 0.08, lowValid: 0.8, minGridPoints: 7 },
};

/** 시선 방향(C1·C5)의 잠정 기준값. 입력은 MediaPipe의 고개 각도(도)와 눈 방향·감김 점수(0~1)다(signals.ts).
 *  (설계: docs/practice-track/2026-12-04-gaze-direction-simplify-design.md)
 *  판정(direction.ts): 왼쪽·오른쪽은 고개와 눈을 따로 보고, 어느 하나라도 정면 기준에서 그쪽으로 문턱을 넘으면 그 방향이다.
 *  고개 문턱은 기준 잡기에서 그 점을 볼 때 고개가 움직인 만큼의 hitFraction(최소 headHitMinDeg),
 *  눈 문턱은 기준 잡기의 눈 변화가 eyeSeparated 이상이면 그 변화의 hitFraction(최소 eyeMin), 아니면 eyeDefault.
 *  '아래'는 화면 아래쪽이 아니라 책상(대본·키보드)이다. 책상을 읽으면 눈꺼풀이 내려가 감김 점수가 크게 오른다
 *  (2026-12-04 실측: 책상 0.44~0.56, 화면 어디를 봐도 0.14 이하). 고개 숙임은 보조로만 본다: 기준 잡기 뒤 자세가
 *  4~9도 가라앉아서, 작은 숙임 문턱은 정면을 '아래'로 만들었다(같은 실측).
 *  단위가 도·점수라 기기마다 다시 맞추는 계수는 없다(이전 홍채·코 기하 방식은 기기마다 계수가 4~7배 달랐다). */
export const DIRECTION = { headMinDeg: 4, headHitMinDeg: 3, eyeMin: 0.08, eyeSeparated: 0.16, eyeDefault: 0.3, hitFraction: 0.5,
  /** 아래(책상): 감김 점수 상승 문턱 = 기준 잡기 상승의 hitFraction(최소 lidMin), 상승이 lidMin 미만이면 lidDefault.
   *  고개 숙임 문턱 = 기준 잡기 숙임의 downHeadFraction(최소 downHeadMinDeg). 둘 다 작으면(숙임 < downSeparatedDeg) 기준 잡기 실패 */
  lidMin: 0.15, lidDefault: 0.3, downHeadFraction: 0.7, downHeadMinDeg: 12, downSeparatedDeg: 8,
  /** 감김 점수가 이 이상이면 눈을 감은 것(고개 숙임으로 '아래'가 아니면 판정 못 함) */
  blinkClosed: 0.85,
  smoothMs: 750, settleMs: 700, collectMs: 1300, calibrateHz: 10, trialHz: 4,
  /** 실험실에서 점이 나타난 뒤 버리는 시간: 700ms는 눈을 옮기기에 빠듯했다 */
  labSettleMs: 1200,
  /** 방향 시행 하나에 이보다 적은 프레임이 오면(탭이 가려짐·카메라 끊김) 그 실행은 무효 */
  minTrialFrames: 3 } as const;
/** 방향 실험 한 번의 통과 기준(잠정)과 3회 판정 규칙 */
export const DIRECTION_PASS = { center: 0.85, down: 0.8, side: 0.7, centerAsDownMax: 0.1, unknownMax: 0.15, runsTotal: 3, runsNeeded: 2 } as const;
