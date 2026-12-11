# 0002. 유료 AI API 없이 로컬 모델만 쓴다

- 상태: 채택
- 날짜: 2026-11-14 (꼬리질문 모델 2026-11-16 확정)
- 관련: `backend/app/stt.py`, `backend/app/followup_model.py`, `backend/app/llm.py`, `backend/tests/test_no_external_calls.py`

## 맥락

처음 설계는 OpenAI API로 전사·질문 생성·코칭을 했다. 팀은 유료·외부 API를 쓰지 않기로 했고, 녹음과 답변을 외부로 보내지 않는 편이 개인정보에도 낫다.

## 결정

| 기능 | 방법 |
|---|---|
| 음성 전사 | faster-whisper, 서버 CPU. 서버 설정 `LOCAL_STT_MODEL=small`(2026-12-09부터, 0009) |
| 꼬리질문 | EXAONE 4.0 1.2B (Q4_K_M GGUF, llama-cpp-python). 실패·시간 초과(45초)면 고정 문장 |
| 맞춤 질문 생성 | 규칙 템플릿(`llm.template_questions`). 자소서 경험 문장·Profile 항목(0007)·회사·직무. 자소서·공고 질문의 말투만 로컬 Kanana 15.7B-A3B가 다듬는다(0011) |
| 답변 코칭 | 규칙 기반(`coaching._basic`) |
| 얼굴·시선 | 브라우저 안 MediaPipe(0006). 영상은 브라우저 밖으로 나가지 않는다 |

- 외부 요청은 모델 파일을 처음 한 번 Hugging Face에서 받는 것뿐이다. `test_no_external_calls.py`가 지킨다.
- 꼬리질문 모델 고르기(2026-11-15~16): 후보 셋(Kanana, HyperCLOVAX, EXAONE) 중 EXAONE만 기준을 넘었다. 2차 개선(물어볼 것 주기, 칸 나눈 입력, 실패 시 한 번 재시도) 뒤 형식 검사 10/10, 평균 약 6초, 최대 19초, 메모리 약 1.5 GB. 사람 판단 10/10 쓸 만함.

## 결과

- **EXAONE 라이선스(EXAONE AI Model License 1.2 - NC):** 연구·교육용만 된다. 이 과제와 시연은 되지만, 상업 서비스로 운영하려면 모델을 바꿔야 한다.
- **표기 의무:** 발표·게시물에 "꼬리질문 생성: EXAONE 4.0 1.2B (LG AI Research), EXAONE AI Model License Agreement 1.2 - NC"를 적는다(TODO.md에 있음).
- 전사 `base` 모델은 한국어에서 틀리는 글자가 꽤 있다. `small`로 올릴지는 서버 속도를 재고 정한다(TODO.md).
- 서버가 작아서 전사·꼬리질문은 한 번에 하나씩 처리한다. 동시에 여러 명이 쓰면 기다린다.
