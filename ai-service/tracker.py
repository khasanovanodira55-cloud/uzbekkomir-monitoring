import time
from dataclasses import dataclass, field
from typing import List, Dict, Tuple


@dataclass
class Track:
    track_id: int
    cls_name: str
    x: int
    y: int
    w: int
    h: int
    last_seen: float = field(default_factory=time.time)
    confirmed: bool = False
    reported: bool = False  # whether we already POSTed to backend

    # ---------- OCR voting state (multi-frame plate consensus) ----------
    # Accumulates `plate_text -> summed confidence` across multiple frames.
    plate_votes: Dict[str, float] = field(default_factory=dict)
    # Number of distinct frames each plate has been seen in (1 vote per frame).
    # Used to require multi-frame confirmation before locking.
    plate_frame_count: Dict[str, int] = field(default_factory=dict)
    ocr_attempts: int = 0          # OCR runs that have COMPLETED for this track
    ocr_pending: int = 0           # OCR runs currently in flight (background)
    last_ocr_frame: int = -1       # global frame index of last OCR dispatch
    best_plate: str = ""           # current winning plate
    best_plate_conf: float = 0.0   # winning score (sum of votes)
    plate_locked: bool = False     # True once we have a confident winner
    confirmed_at_frame: int = -1   # frame index when track was first confirmed


def _iou(a: Tuple[int, int, int, int], b: Tuple[int, int, int, int]) -> float:
    ax1, ay1, aw, ah = a
    bx1, by1, bw, bh = b
    ax2, ay2 = ax1 + aw, ay1 + ah
    bx2, by2 = bx1 + bw, by1 + bh
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    iw, ih = max(0, ix2 - ix1), max(0, iy2 - iy1)
    inter = iw * ih
    if inter == 0:
        return 0.0
    union = aw * ah + bw * bh - inter
    return inter / union if union > 0 else 0.0


class IoUTracker:
    """Light multi-object tracker by IoU + age. Good enough for slow-moving trucks at a weight station."""

    def __init__(self, iou_threshold: float = 0.3, max_age_s: float = 5.0, min_confirm_frames: int = 2):
        self.iou_threshold = iou_threshold
        self.max_age_s = max_age_s
        self.min_confirm_frames = min_confirm_frames
        self._next_id = 1
        self._tracks: Dict[int, Track] = {}
        self._hits: Dict[int, int] = {}

    def update(self, detections) -> List[Track]:
        now = time.time()
        used = set()

        # 1) Match existing tracks
        for det in detections:
            box = (det.x, det.y, det.w, det.h)
            best_id, best_iou = None, 0.0
            for tid, tr in self._tracks.items():
                if tid in used:
                    continue
                iou = _iou(box, (tr.x, tr.y, tr.w, tr.h))
                if iou > best_iou:
                    best_id, best_iou = tid, iou
            if best_id is not None and best_iou >= self.iou_threshold:
                tr = self._tracks[best_id]
                tr.x, tr.y, tr.w, tr.h = box
                tr.last_seen = now
                tr.cls_name = det.cls_name
                used.add(best_id)
                self._hits[best_id] = self._hits.get(best_id, 0) + 1
                if not tr.confirmed and self._hits[best_id] >= self.min_confirm_frames:
                    tr.confirmed = True
            else:
                tid = self._next_id
                self._next_id += 1
                self._tracks[tid] = Track(track_id=tid, cls_name=det.cls_name, x=box[0], y=box[1], w=box[2], h=box[3], last_seen=now)
                self._hits[tid] = 1
                used.add(tid)

        # 2) Remove stale tracks
        stale = [tid for tid, tr in self._tracks.items() if now - tr.last_seen > self.max_age_s]
        for tid in stale:
            del self._tracks[tid]
            self._hits.pop(tid, None)

        return list(self._tracks.values())

    def reset(self) -> None:
        """Clear all tracks (used after camera re-activation)."""
        self._tracks.clear()
        self._hits.clear()
        self._next_id = 1

    def get_stale(self, now: float | None = None) -> List[Track]:
        """Return tracks about to be removed — useful for last-chance reporting."""
        now = now if now is not None else time.time()
        return [t for t in self._tracks.values()
                if now - t.last_seen > self.max_age_s * 0.6]
