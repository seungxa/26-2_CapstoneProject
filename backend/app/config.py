import logging
import math
import os
from collections.abc import Mapping
from pathlib import Path
from urllib.parse import urlsplit

BASE_DIR = Path(__file__).resolve().parent.parent
log = logging.getLogger(__name__)


def _load_dotenv() -> None:
    env = BASE_DIR / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


_load_dotenv()


def sqlalchemy_url(url: str) -> str:
    """The database URL SQLAlchemy should open. Supabase gives postgresql://… (or postgres://…), which SQLAlchemy
    opens with psycopg2; this app installs psycopg 3 only, so those become postgresql+psycopg://…"""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


class ConfigError(ValueError):
    """환경변수 값이 잘못됐다. 메시지에 변수 이름을 담는다(값이 비밀일 수 있는 변수는 값을 싣지 않는다)."""


def _number(env: Mapping[str, str], name: str, default, kind):
    raw = (env.get(name) or "").strip()
    if not raw:
        return default
    try:
        return kind(raw)
    except ValueError:
        what = "정수" if kind is int else "숫자"
        raise ConfigError(f"{name}은(는) {what}여야 해요(지금 값: {raw!r})") from None


class Settings:
    """환경변수(기본: os.environ, backend/.env 포함)에서 만든 설정. 테스트는 매핑을 넘겨 따로 만들 수 있다."""

    def __init__(self, env: Mapping[str, str] | None = None):
        env = os.environ if env is None else env
        self.practice_insights_enabled = env.get("PRACTICE_INSIGHTS_ENABLED", "false").lower() == "true"
        self.database_url: str = sqlalchemy_url(env.get("DATABASE_URL") or f"sqlite:///{BASE_DIR / 'jobseeker.db'}")
        # true일 때만 개발 모드(로그인 없이 X-User-Id). 그 밖의 값은 인증을 켠 것으로 본다
        self.auth_disabled: bool = env.get("AUTH_DISABLED", "false").lower() == "true"
        self.app_env: str = env.get("APP_ENV", "development").strip().lower()
        self.jwt_mode: str = env.get("SUPABASE_JWT_MODE", "hs256").strip().lower()
        self.jwt_secret: str = env.get("SUPABASE_JWT_SECRET", "")
        self.supabase_url: str = env.get("SUPABASE_URL", "").rstrip("/")
        self.supabase_service_key: str = env.get("SUPABASE_SERVICE_ROLE_KEY", "")
        self.storage_bucket: str = env.get("STORAGE_BUCKET", "recordings")
        # 로컬 녹음 폴더. e2e·테스트는 실행마다 임시 폴더를 넘겨 개발용 녹음을 건드리지 않는다
        self.local_recordings_dir: Path = Path(env.get("RECORDINGS_DIR") or BASE_DIR / "recordings")
        # 외부 AI 서비스는 쓰지 않는다. 예전 설정에 남은 키는 읽지 않고, 시작할 때 무시한다고 경고만 남긴다(check)
        self._leftover_openai_key: bool = bool((env.get("OPENAI_API_KEY") or "").strip())
        # 음성 전사 제공자: local(faster-whisper, 외부 전송 없음) | off
        self.stt_provider: str = (env.get("STT_PROVIDER") or "local").strip().lower()
        # 로컬 전사: 다국어 Whisper 크기(tiny·base·small·medium·large-v3 등)나 모델 폴더 경로
        self.local_stt_model: str = env.get("LOCAL_STT_MODEL") or "base"
        self.local_stt_device: str = env.get("LOCAL_STT_DEVICE") or "cpu"
        self.local_stt_compute_type: str = env.get("LOCAL_STT_COMPUTE_TYPE") or "int8"
        self.local_stt_cpu_threads: int = _number(env, "LOCAL_STT_CPU_THREADS", min(4, os.cpu_count() or 1), int)
        self.local_stt_beam_size: int = _number(env, "LOCAL_STT_BEAM_SIZE", 5, int)
        # 모델 캐시 폴더(비우면 Hugging Face 기본 캐시 ~/.cache/huggingface). 한 번 받으면 네트워크 없이 다시 쓴다
        self.local_stt_model_dir: str = env.get("LOCAL_STT_MODEL_DIR", "")
        self.local_stt_allow_download: bool = env.get("LOCAL_STT_ALLOW_DOWNLOAD", "true").lower() == "true"
        # 서버 시작 때 전사 모델을 뒤에서 미리 불러옴(첫 녹음이 로딩을 기다리지 않고, 배포 서버의 메모리에 상주). 배포에서는 true
        self.local_stt_preload: bool = env.get("LOCAL_STT_PRELOAD", "false").lower() == "true"
        # 다른 전사가 도는 동안 기다리는 최대 시간(초)과 자동 전사할 최대 녹음 길이(초)
        self.local_stt_queue_timeout_sec: float = _number(env, "LOCAL_STT_QUEUE_TIMEOUT_SEC", 60.0, float)
        self.local_stt_max_audio_sec: float = _number(env, "LOCAL_STT_MAX_AUDIO_SEC", 900.0, float)
        # 꼬리질문 모델: local(llama.cpp로 이 서버 CPU에서 생성, 외부 전송 없음) | off(고정 문장만). 그 밖의 값은 off로 본다
        self.followup_model: str = (env.get("FOLLOWUP_MODEL") or "local").strip().lower()
        # 쓸 모델: Hugging Face 저장소와 그 안의 GGUF 파일. 기본값은 로컬 시험으로 정했다(비상업 라이선스):
        # docs/adr/0002-local-ai-only.md
        self.followup_model_repo: str = env.get("FOLLOWUP_MODEL_REPO") or "LGAI-EXAONE/EXAONE-4.0-1.2B-GGUF"
        self.followup_model_file: str = env.get("FOLLOWUP_MODEL_FILE") or "EXAONE-4.0-1.2B-Q4_K_M.gguf"
        # 모델 캐시 폴더(비우면 Hugging Face 기본 캐시)
        self.followup_model_dir: str = env.get("FOLLOWUP_MODEL_DIR", "")
        self.followup_threads: int = _number(env, "FOLLOWUP_THREADS", min(4, os.cpu_count() or 1), int)
        # 앞 생성을 기다리는 시간과 생성 시간을 합친 상한(초). 넘으면 고정 문장을 쓴다
        self.followup_timeout_sec: float = _number(env, "FOLLOWUP_TIMEOUT_SEC", 45.0, float)
        self.followup_allow_download: bool = env.get("FOLLOWUP_ALLOW_DOWNLOAD", "true").lower() == "true"
        self.followup_preload: bool = env.get("FOLLOWUP_PRELOAD", "false").lower() == "true"
        # 맞춤 질문 다듬기 모델: local(규칙 질문의 말투만 고친다, docs/adr/0011-question-polish-model.md) | off(규칙 질문 그대로).
        # 기본은 off: 기본 모델은 메모리를 약 10.4 GB 쓴다(16 GB 서버에서만 켠다). 캐시 폴더·내려받기 허용은 꼬리질문 설정을 같이 쓴다
        self.polish_model: str = (env.get("POLISH_MODEL") or "off").strip().lower()
        self.polish_model_repo: str = env.get("POLISH_MODEL_REPO") or "mradermacher/kanana-1.5-15.7b-a3b-instruct-GGUF"
        self.polish_model_file: str = env.get("POLISH_MODEL_FILE") or "kanana-1.5-15.7b-a3b-instruct.Q4_K_M.gguf"
        self.polish_threads: int = _number(env, "POLISH_THREADS", min(4, os.cpu_count() or 1), int)
        # 한 번의 질문 만들기에서 다듬기에 쓰는 시간 상한(초). 넘으면 남은 질문은 규칙 질문 그대로 저장한다
        self.polish_timeout_sec: float = _number(env, "POLISH_TIMEOUT_SEC", 60.0, float)
        self.polish_preload: bool = env.get("POLISH_PRELOAD", "false").lower() == "true"
        # 원본 녹음 보관 기간(일)과 만료 녹음 정리 주기(분)
        self.audio_retention_days: int = _number(env, "AUDIO_RETENTION_DAYS", 30, int)
        self.purge_interval_min: int = _number(env, "PURGE_INTERVAL_MIN", 60, int)
        # 사용자 기준 날짜(D-day, 마감 정렬, 다가오는 일정)를 정하는 시간대. 배포 서버 시계는 UTC다
        self.app_timezone: str = (env.get("APP_TIMEZONE") or "Asia/Seoul").strip()
        self.cors_origins: list[str] = [o.strip() for o in env.get("CORS_ORIGINS", "http://localhost:5173").split(",")
                                        if o.strip()]

    def check(self) -> None:
        """서버 시작 전에 부른다. 띄워도 동작할 수 없는 조합은 ConfigError, 배포라면 위험한 조합은 경고 로그."""
        if self.app_env == "production" and self.auth_disabled:
            raise ConfigError("APP_ENV=production에서는 AUTH_DISABLED=true를 사용할 수 없어요")
        if self.jwt_mode not in {"hs256", "jwks"}:
            raise ConfigError("SUPABASE_JWT_MODE은 hs256 또는 jwks여야 해요")
        if not self.auth_disabled:
            if self.jwt_mode == "hs256" and not self.jwt_secret:
                raise ConfigError("AUTH_DISABLED=false이면 SUPABASE_JWT_SECRET 또는 SUPABASE_JWT_MODE=jwks 설정이 필요해요")
            url = urlsplit(self.supabase_url)
            local_http = url.scheme == "http" and url.hostname in {"localhost", "127.0.0.1", "::1"}
            if (not url.hostname or (url.scheme != "https" and not local_http)
                    or url.username is not None or url.password is not None
                    or url.path or url.query or url.fragment):
                raise ConfigError("SUPABASE_URL에는 프로젝트의 HTTPS 원점 주소가 필요해요(로컬 루프백은 HTTP 허용)")
        if not (0 < self.followup_timeout_sec < math.inf):
            raise ConfigError("FOLLOWUP_TIMEOUT_SEC must be a number of seconds greater than 0")
        try:
            from zoneinfo import ZoneInfo
            ZoneInfo(self.app_timezone)
        except Exception:
            raise ConfigError(f"APP_TIMEZONE must be a time zone name such as Asia/Seoul (now: {self.app_timezone!r})") from None
        if self.followup_threads < 1:
            raise ConfigError("FOLLOWUP_THREADS must be at least 1")
        if self.polish_threads < 1:
            raise ConfigError("POLISH_THREADS must be at least 1")
        if not (0 < self.polish_timeout_sec < math.inf):
            raise ConfigError("POLISH_TIMEOUT_SEC must be a number of seconds greater than 0")
        if self.auth_disabled and not self.database_url.startswith("sqlite"):
            log.warning("AUTH_DISABLED=true(개발 모드)로 Postgres에 연결합니다: X-User-Id 헤더를 그대로 믿어요. "
                        "배포 환경이라면 AUTH_DISABLED=false로 두세요")
        if self._leftover_openai_key:
            log.warning("OPENAI_API_KEY is ignored: this app uses no external AI service. Remove it from the environment")


settings = Settings()
