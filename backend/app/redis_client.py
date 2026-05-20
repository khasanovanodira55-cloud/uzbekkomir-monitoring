import json
import logging
from typing import Any, Optional
import redis.asyncio as aioredis

from .config import get_settings

log = logging.getLogger("redis")
settings = get_settings()

CHANNEL_DETECTIONS = "detections:new"
CHANNEL_CAMERA = "cameras:status"


class RedisBus:
    def __init__(self) -> None:
        self._redis: Optional[aioredis.Redis] = None

    async def connect(self) -> None:
        self._redis = aioredis.from_url(
            f"redis://{settings.redis_host}:{settings.redis_port}/0",
            encoding="utf-8",
            decode_responses=True,
        )
        try:
            await self._redis.ping()
            log.info("Redis connected at %s:%s", settings.redis_host, settings.redis_port)
        except Exception as e:
            log.warning("Redis ping failed: %s", e)

    async def close(self) -> None:
        if self._redis:
            try:
                await self._redis.aclose()
            except AttributeError:
                # redis<5 fallback
                await self._redis.close()

    @property
    def client(self) -> aioredis.Redis:
        assert self._redis is not None, "Redis not connected"
        return self._redis

    async def publish(self, channel: str, payload: Any) -> None:
        if not self._redis:
            return
        try:
            await self._redis.publish(channel, json.dumps(payload, default=str))
        except Exception as e:
            log.warning("Redis publish failed: %s", e)


bus = RedisBus()
