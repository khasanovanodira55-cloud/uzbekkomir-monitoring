from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class AISettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file="../.env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    ai_host: str = "0.0.0.0"
    ai_port: int = 9000
    backend_url: str = "http://localhost:8000"
    ai_service_token: str = "ai-service-internal-token-change-me"

    camera_source: str = "0"
    camera_id: int = 1

    yolo_model: str = "yolov8n.pt"
    yolo_confidence: float = 0.20
    yolo_device: str = "cpu"
    detect_classes: str = "2,3,5,7"  # COCO car/motorcycle/bus/truck
    frame_width: int = 1280
    frame_height: int = 720
    frame_fps: int = 15

    ocr_langs: str = "en,ru"
    ocr_enabled: bool = True

    @property
    def class_filter(self) -> List[int]:
        return [int(x.strip()) for x in self.detect_classes.split(",") if x.strip()]

    @property
    def ocr_lang_list(self) -> List[str]:
        return [x.strip() for x in self.ocr_langs.split(",") if x.strip()]


@lru_cache
def get_ai_settings() -> AISettings:
    return AISettings()
