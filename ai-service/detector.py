import logging
from dataclasses import dataclass
from typing import List
import numpy as np

log = logging.getLogger("detector")


@dataclass
class Detection:
    cls_id: int
    cls_name: str
    confidence: float
    x: int
    y: int
    w: int
    h: int


class VehicleDetector:
    """YOLOv8 wrapper. COCO classes by default: car=2, motorcycle=3, bus=5, truck=7."""

    def __init__(self, model_path: str, device: str, conf: float, class_filter: List[int]):
        from ultralytics import YOLO
        log.info("Loading YOLO model: %s on %s", model_path, device)
        self.model = YOLO(model_path)
        self.device = device
        self.conf = conf
        self.class_filter = class_filter
        self.names = self.model.names  # {id: name}

    def detect(self, frame: np.ndarray) -> List[Detection]:
        results = self.model.predict(
            source=frame,
            conf=self.conf,
            classes=self.class_filter,
            device=self.device,
            verbose=False,
        )
        out: List[Detection] = []
        if not results:
            return out
        r = results[0]
        if r.boxes is None or len(r.boxes) == 0:
            return out
        boxes = r.boxes.xyxy.cpu().numpy()
        confs = r.boxes.conf.cpu().numpy()
        clses = r.boxes.cls.cpu().numpy().astype(int)
        for (x1, y1, x2, y2), c, k in zip(boxes, confs, clses):
            out.append(Detection(
                cls_id=int(k),
                cls_name=self.names.get(int(k), str(k)),
                confidence=float(c),
                x=int(x1), y=int(y1),
                w=int(x2 - x1), h=int(y2 - y1),
            ))
        return out
