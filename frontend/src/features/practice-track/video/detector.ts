import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_internal.wasm?url";
import type { Point } from "./metrics";
import { gazeSignals, type GazeSignals } from "./gaze/signals";

import {setDetectorMetadata} from "./runtime";
export {faceDetectorMetadata} from "./runtime";

export type FaceDetector = { detect(video: HTMLVideoElement, timestampMs: number): Point[] | null; close(): void;
  /** 마지막 detect의 고개 각도·눈 방향 점수(시선 방향용). 얼굴이 없었으면 null */
  signals?(): GazeSignals | null };

/** MediaPipe 공식 Face Landmarker 모델. 카메라 분석을 켤 때만 내려받는다(VITE_FACE_MODEL_URL로 바꿀 수 있음) */
const MODEL_URL = (import.meta.env.VITE_FACE_MODEL_URL as string | undefined)
  || "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

/** 얼굴 특징점 검출기를 만든다. 라이브러리는 이때 처음 불러오므로 카메라 분석을 켜지 않으면 받지 않는다.
 *  WASM은 이 앱과 함께 배포한 파일을 쓴다. GPU로 만들지 못하면 CPU로 다시 시도한다. */
export async function loadFaceDetector(): Promise<FaceDetector> {
  // e2e 전용(playwright.config.ts가 켬). 프로덕션 빌드에서는 조건이 false로 고정돼 이 분기가 빠진다
  if (import.meta.env.VITE_E2E_FAKE_FACE === "true") { setDetectorMetadata({delegate:"synthetic"}); return (await import("./fakeDetector")).loadFakeDetector(); }
  const { FaceLandmarker } = await import("@mediapipe/tasks-vision");
  const create = (delegate: "GPU" | "CPU") => FaceLandmarker.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: "VIDEO",
    numFaces: 1,
    // 시선 방향(C1): 고개 각도와 눈 방향 점수. 같은 모델이 함께 내는 출력이라 따로 받는 모델은 없다
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });
  const landmarker = await create("GPU").then(model=>{setDetectorMetadata({delegate:"GPU"});return model;}).catch(async()=>{const model=await create("CPU");setDetectorMetadata({delegate:"CPU"});return model;});
  let last: GazeSignals | null = null;
  return {
    detect: (video, ts) => {
      setDetectorMetadata({cameraWidth:video.videoWidth||null,cameraHeight:video.videoHeight||null});
      const r = landmarker.detectForVideo(video, ts);
      const points = r.faceLandmarks[0] ?? null;
      last = points ? gazeSignals(r.faceBlendshapes?.[0]?.categories, r.facialTransformationMatrixes?.[0]?.data) : null;
      return points;
    },
    signals: () => last,
    close: () => landmarker.close(),
  };
}
