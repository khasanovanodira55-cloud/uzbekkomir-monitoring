import logging
import time
import cv2
from typing import Optional

log = logging.getLogger("camera")


class CameraSource:
    """
    Unified camera source. Supports:
      - integer index for USB / built-in webcam (e.g. "0")
      - rtsp://... URLs
      - http://... MJPEG/HTTP streams
      - /path/to/video.mp4 file
    """

    def __init__(self, source: str, width: int = 1280, height: int = 720, fps: int = 15):
        self.source_str = source
        self.width = width
        self.height = height
        self.fps = fps
        self.cap: Optional[cv2.VideoCapture] = None
        self._is_file = False

    def _resolve(self):
        s = self.source_str.strip()
        if s.isdigit():
            return int(s)
        return s

    def open(self) -> bool:
        src = self._resolve()

        # macOS prefers AVFoundation; Linux V4L2; for RTSP use FFMPEG.
        if isinstance(src, int):
            self.cap = cv2.VideoCapture(src, cv2.CAP_AVFOUNDATION) \
                if hasattr(cv2, "CAP_AVFOUNDATION") else cv2.VideoCapture(src)
        elif isinstance(src, str) and src.lower().startswith("rtsp://"):
            self.cap = cv2.VideoCapture(src, cv2.CAP_FFMPEG)
        else:
            self.cap = cv2.VideoCapture(src)
            self._is_file = True

        if not self.cap or not self.cap.isOpened():
            log.error("Failed to open camera source: %s", self.source_str)
            return False

        if not self._is_file:
            self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.width)
            self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.height)
            self.cap.set(cv2.CAP_PROP_FPS, self.fps)
            self.cap.set(cv2.CAP_PROP_BUFFERSIZE, 2)

        log.info("Camera opened: %s (%dx%d @ %dfps)",
                 self.source_str, self.width, self.height, self.fps)
        return True

    def read(self):
        if not self.cap:
            return False, None
        ok, frame = self.cap.read()
        # Loop video files in dev/demo
        if not ok and self._is_file:
            self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
            time.sleep(0.05)
            ok, frame = self.cap.read()
        return ok, frame

    def release(self):
        if self.cap:
            self.cap.release()
            self.cap = None
