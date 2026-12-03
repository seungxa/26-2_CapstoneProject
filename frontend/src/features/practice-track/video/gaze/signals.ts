/** 시선 방향(C1)의 입력 신호. MediaPipe Face Landmarker가 함께 내는 두 출력에서 숫자 다섯 개만 뽑는다:
 *  - 고개 각도(도): 얼굴 변환 행렬(outputFacialTransformationMatrixes)의 정면 방향 벡터
 *  - 눈 방향·감김 점수(0~1): 표정 점수(outputFaceBlendshapes)의 eyeLook*·eyeBlink*. Left·Right는 피사체 기준이라
 *    좌우 반전하지 않은 원본 프레임을 넣어야 한다(화면 거울 표시와 무관)
 *  직접 만든 홍채·코 기하와 달리 기기마다 계수를 맞출 필요가 없다. 신호는 이 탭 메모리에서만 쓰고 저장·전송하지 않는다. */

export type GazeSignals = {
  /** 고개 좌우·상하 각도(도). 부호는 행렬 규약을 따르므로 판정은 기준 잡기와의 차이로만 쓴다 */
  yaw: number;
  pitch: number;
  /** 눈 가로 점수: 피사체 오른쪽이 +, 왼쪽이 −(대략 −1~1) */
  eyeH: number;
  /** 눈 세로 점수: 아래가 +, 위가 − */
  eyeV: number;
  /** 두 눈 감김 점수 평균(0~1) */
  blink: number;
};

type Category = { categoryName: string; score: number };
const DEG = 180 / Math.PI;

export function gazeSignals(categories: Category[] | undefined, matrix: number[] | undefined): GazeSignals | null {
  if (!categories || !matrix || matrix.length !== 16) return null;
  const s = (name: string) => categories.find((c) => c.categoryName === name)?.score ?? 0;
  // 열 우선 4×4: 셋째 열(8·9·10)이 정면 방향(정준 얼굴의 +z)이 향하는 곳
  const fx = matrix[8], fy = matrix[9], fz = matrix[10];
  const out: GazeSignals = {
    yaw: Math.atan2(fx, fz) * DEG,
    pitch: Math.atan2(fy, Math.hypot(fx, fz)) * DEG,
    eyeH: (s("eyeLookOutRight") + s("eyeLookInLeft")) / 2 - (s("eyeLookOutLeft") + s("eyeLookInRight")) / 2,
    eyeV: (s("eyeLookDownLeft") + s("eyeLookDownRight")) / 2 - (s("eyeLookUpLeft") + s("eyeLookUpRight")) / 2,
    blink: (s("eyeBlinkLeft") + s("eyeBlinkRight")) / 2,
  };
  return Object.values(out).every(Number.isFinite) ? out : null;
}
