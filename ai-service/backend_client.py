import logging
from datetime import datetime, timezone
from typing import Optional
import httpx

log = logging.getLogger("backend_client")


class BackendClient:
    def __init__(self, base_url: str, ai_token: str):
        self.base_url = base_url.rstrip("/")
        self.headers = {"X-AI-Token": ai_token, "Content-Type": "application/json"}
        self.client = httpx.AsyncClient(timeout=5.0)

    async def post_detection(
        self,
        camera_id: int,
        class_name: str,
        confidence: float,
        bbox: tuple[int, int, int, int],
        track_id: Optional[int] = None,
        plate_text: Optional[str] = None,
        plate_conf: Optional[float] = None,
    ):
        x, y, w, h = bbox
        payload = {
            "camera_id": camera_id,
            "track_id": track_id,
            "class_name": class_name,
            "confidence": confidence,
            "bbox_x": x, "bbox_y": y, "bbox_w": w, "bbox_h": h,
            "plate_text": plate_text,
            "plate_conf": plate_conf,
            "detected_at": datetime.now(timezone.utc).isoformat(),
        }
        try:
            r = await self.client.post(f"{self.base_url}/api/detections", json=payload, headers=self.headers)
            if r.status_code >= 400:
                log.warning("Detection POST failed: %s %s", r.status_code, r.text[:200])
        except Exception as e:
            log.debug("Detection POST error: %s", e)

    async def heartbeat(self, camera_id: int, status: str, fps: int, resolution: str) -> Optional[dict]:
        """POSTs heartbeat to backend. Returns camera state (including is_active) on success."""
        try:
            r = await self.client.post(
                f"{self.base_url}/api/cameras/{camera_id}/heartbeat",
                json={"status": status, "fps": fps, "resolution": resolution},
                headers=self.headers,
            )
            if r.status_code >= 400:
                log.debug("Heartbeat failed: %s %s", r.status_code, r.text[:200])
                return None
            return r.json()
        except Exception as e:
            log.debug("Heartbeat error: %s", e)
            return None

    async def close(self):
        await self.client.aclose()
