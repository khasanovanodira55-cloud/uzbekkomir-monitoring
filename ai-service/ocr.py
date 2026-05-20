"""
License plate OCR for Uzbek vehicle plates — high-accuracy multi-frame voting.

Architecture (per vehicle crop):
  1. Plate localization — find the actual plate rectangle inside the vehicle
     bbox using contour analysis + aspect-ratio filtering. This is critical:
     running OCR on the whole vehicle picks up brand names, dirt, etc.
  2. For each plate candidate:
     a. Multi-variant preprocessing (3 versions: CLAHE, OTSU, adaptive)
     b. Run EasyOCR with Latin allowlist + tight thresholds
     c. Normalize result, strip noise, fix Cyrillic homoglyphs
     d. Validate against UZ plate templates with per-position char correction
  3. Return ranked candidates so the caller can vote across many frames.

Caller (main.worker_loop) accumulates votes per track and only reports the
plate when the cumulative confidence crosses a high threshold (~3 confirmations).
"""
import logging
import re
from typing import List, Optional, Tuple

import cv2
import numpy as np

log = logging.getLogger("ocr")

# ===================== Plate format templates =====================
# Uzbek plates after 2008 reform:
#   OLD: "01 A 123 BC"   -> region(2d) + 1 letter + 3 digits + 2 letters   (8 chars)
#   NEW: "01 123 ABC"    -> region(2d) + 3 digits + 3 letters              (8 chars)
# Railway wagon numbers (used for coal wagons) are 8 digits.
_PLATE_OLD = re.compile(r"^([0-9]{2})([A-Z])([0-9]{3})([A-Z]{2})$")  # 01A123BC
_PLATE_NEW = re.compile(r"^([0-9]{2})([0-9]{3})([A-Z]{3})$")          # 01123ABC
_WAGON_NUM = re.compile(r"^([0-9]{8})$")                              # 12345678

# Valid Uzbek region codes (first 2 digits) — strict whitelist boosts accuracy.
_VALID_REGIONS = {
    "01", "10",  # Toshkent shahar
    "20", "21", "22", "23", "24", "25",  # Andijon
    "30", "33",  # Buxoro
    "40", "43",  # Jizzax
    "50", "53",  # Qashqadaryo
    "60", "63",  # Navoiy
    "70", "75",  # Namangan
    "80", "85",  # Samarqand
    "90", "95",  # Surxondaryo
    "11", "12", "13", "14", "15", "16", "17", "18", "19",  # Toshkent vil.
    "26", "27", "28", "29",  # extra Andijon
    "70", "71", "72", "73", "74",  # extra Namangan
    "75", "76", "77", "78", "79",  # extra Farg'ona
    "85", "86", "87", "88", "89",  # extra Samarqand
    "95", "96", "97", "98", "99",  # extra Surxondaryo
    "44", "45",  # Xorazm
    "46", "47", "48",  # Qoraqalpogiston
}

# Cyrillic homoglyph map → Latin (Uzbek plates are stamped in Latin)
_CYR2LAT = str.maketrans({
    "А": "A", "В": "B", "С": "C", "Е": "E", "Н": "H", "К": "K",
    "М": "M", "О": "O", "Р": "P", "Т": "T", "У": "Y", "Х": "X",
    "І": "I", "З": "3", "Ѕ": "S", "Ј": "J", "Ї": "I", "Ё": "E",
})

# Character confusion fixes — applied per position when format is known.
_DIGIT_FIX = {"O": "0", "Q": "0", "D": "0", "U": "0",
              "I": "1", "L": "1", "T": "1",
              "Z": "2",
              "S": "5",
              "B": "8",
              "G": "6",
              "A": "4"}
_LETTER_FIX = {"0": "O", "1": "I", "2": "Z", "5": "S", "8": "B", "6": "G",
               "4": "A", "7": "T", "9": "P"}

# Brand-name junk we sometimes pick up from truck/wagon bodies — never plates.
_JUNK = {
    "TOYOTA", "HONDA", "VOLVO", "ISUZU", "DAEWOO", "CHEVROLET", "NEXIA",
    "KAMAZ", "MAN", "MERCEDES", "BENZ", "HYUNDAI", "MAZDA", "FORD", "BMW",
    "AUDI", "LEXUS", "GENERAL", "MOTORS", "DIESEL", "POWER", "TURBO",
    "CARGO", "TIPPER", "DUMP", "MINING", "COAL", "UZBEK", "UZBEKKOMIR",
    "POLICE", "MILITSIYA", "SERVICE", "EXPRESS", "GAZ", "MAZ", "KIA",
    "CAPTIVA", "EPICA", "MATIZ", "SPARK", "DAMAS", "LABO", "GENTRA",
    "COBALT", "TRACKER", "MALIBU", "TAHOE", "SUBURBAN",
}


# ===================== Plate localization =====================
def _find_plate_candidates(vehicle_crop: np.ndarray) -> List[np.ndarray]:
    """Locate plate-shaped rectangles inside a vehicle crop.

    Returns list of plate sub-images (BGR). Order: highest-quality first.
    Always includes fallback regions (bottom strip, full crop) so OCR has a
    chance even when contour detection misses the plate (small/blurry crops).
    """
    if vehicle_crop is None or vehicle_crop.size == 0:
        return []

    H, W = vehicle_crop.shape[:2]
    gray = cv2.cvtColor(vehicle_crop, cv2.COLOR_BGR2GRAY)

    # Bilateral filter preserves edges but removes texture noise
    filtered = cv2.bilateralFilter(gray, 11, 17, 17)

    # Edge detection
    edges = cv2.Canny(filtered, 30, 200)

    # Morphological close to bridge plate character gaps
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (17, 5))
    closed = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, kernel)

    contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contours = sorted(contours, key=cv2.contourArea, reverse=True)[:20]

    candidates: List[Tuple[int, np.ndarray]] = []  # (score, crop)

    for c in contours:
        x, y, w, h = cv2.boundingRect(c)
        if w < 40 or h < 12:
            continue
        if w > W * 0.95 or h > H * 0.50:
            continue

        aspect = w / float(h)
        # Real UZ plates are ~4.5:1 (long) or ~2:1 (square 2-row), wagons ~5:1.
        # Phone-screen previews can compress aspect — be lenient.
        if not (1.8 <= aspect <= 7.0):
            continue

        # Relax vertical position (phone-shown images may be centered)
        center_y_pct = (y + h / 2) / float(H)
        if center_y_pct < 0.20:
            continue

        # Pad slightly to capture full chars
        pad = 4
        x0 = max(0, x - pad)
        y0 = max(0, y - pad)
        x1 = min(W, x + w + pad)
        y1 = min(H, y + h + pad)
        crop = vehicle_crop[y0:y1, x0:x1]

        # Score = closeness to ideal aspect 4.5 + bigger is better
        ideal = 4.5
        aspect_score = 1.0 / (1.0 + abs(aspect - ideal))
        size_score = (w * h) / float(W * H)
        score = aspect_score * 100 + size_score * 50 + center_y_pct * 20
        candidates.append((int(score * 100), crop))

    candidates.sort(key=lambda t: t[0], reverse=True)

    result = [c for _, c in candidates[:4]]

    # Fallback strips — try multiple slices so we don't miss the plate when
    # contour detection fails (small crops, low-light, camera shake).
    fallbacks = [
        vehicle_crop[int(H * 0.45):H, :],   # bottom 55%
        vehicle_crop[int(H * 0.60):H, :],   # bottom 40%
        vehicle_crop[int(H * 0.30):int(H * 0.85), :],  # middle band
    ]
    for fb in fallbacks:
        if fb.size > 0:
            result.append(fb)

    # Last resort — full crop. Slow but never empty-handed.
    result.append(vehicle_crop)
    return result


# ===================== Preprocessing =====================
def _preprocess_variants(crop: np.ndarray) -> List[np.ndarray]:
    """Return up to 3 preprocessed variants tuned for plate OCR.

    Variants:
      1. CLAHE-enhanced grayscale (best for normal contrast)
      2. OTSU-binarized (best for clean printed plates)
      3. Adaptive-binarized (best for uneven lighting)
    """
    if crop is None or crop.size == 0:
        return []
    h, w = crop.shape[:2]
    if h < 15 or w < 50:
        return []

    # 1. Upscale small crops so chars are at least ~40 px tall
    target_h = 120
    if h < target_h:
        scale = target_h / h
        crop = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    elif h > 300:
        scale = 300.0 / h
        crop = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)

    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY) if len(crop.shape) == 3 else crop

    variants: List[np.ndarray] = []

    # Variant 1: CLAHE
    clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
    variants.append(clahe.apply(gray))

    # Variant 2: OTSU binarization (after gentle blur)
    blurred = cv2.GaussianBlur(gray, (3, 3), 0)
    _, otsu = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    # Make sure dark text on light background (most plates) — invert if needed
    if np.mean(otsu) < 127:
        otsu = cv2.bitwise_not(otsu)
    variants.append(otsu)

    # Variant 3: Adaptive threshold for uneven lighting
    adaptive = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                                     cv2.THRESH_BINARY, 19, 9)
    variants.append(adaptive)

    return variants


# ===================== Text normalization & validation =====================
def _normalize(raw: str) -> str:
    """Strip noise, uppercase, translate Cyrillic look-alikes to Latin."""
    t = raw.upper().translate(_CYR2LAT)
    return re.sub(r"[^A-Z0-9]", "", t)


def _classify_and_fix(text: str) -> Optional[Tuple[str, str, float]]:
    """
    Try to match `text` to a known Uzbek plate template, applying per-position
    character corrections. Returns (corrected_text, format_name, quality) or None.

    `quality` ∈ [0.0, 1.0] — higher means fewer corrections needed and the
    region code is on the whitelist.
    """
    n = len(text)
    if n < 7 or n > 9:
        return None
    if text in _JUNK:
        return None
    n_digits = sum(c.isdigit() for c in text)
    n_alpha = sum(c.isalpha() for c in text)
    if n_digits < 2 or n_alpha < 1:
        if not _WAGON_NUM.fullmatch(text):
            return None

    # Try all 8-char templates; pick the one with the fewest forced edits.
    if n == 8:
        attempts: List[Tuple[int, str, str]] = []  # (fixes, plate, fmt)

        patterns = [
            (["d", "d", "L", "d", "d", "d", "L", "L"], _PLATE_OLD, "uz_old"),
            (["d", "d", "d", "d", "d", "L", "L", "L"], _PLATE_NEW, "uz_new"),
            (["d"] * 8,                                 _WAGON_NUM, "wagon"),
        ]
        for pat, regex, name in patterns:
            fix = _force_pattern(text, pat)
            if fix and regex.fullmatch(fix):
                fixes = sum(1 for a, b in zip(text, fix) if a != b)
                attempts.append((fixes, fix, name))

        if attempts:
            attempts.sort(key=lambda t: t[0])  # fewest edits wins
            fixes, plate, fmt = attempts[0]

            # Quality scoring
            quality = max(0.0, 1.0 - 0.20 * fixes)  # each correction costs 20%
            if fmt != "wagon" and plate[:2] in _VALID_REGIONS:
                quality = min(1.0, quality + 0.15)  # known region bonus
            return plate, fmt, quality

    return None


def _force_pattern(text: str, pattern: List[str]) -> Optional[str]:
    """Coerce each char in `text` to match the expected slot ('d'=digit, 'L'=letter).
    Returns the corrected string or None if any position cannot be fixed."""
    if len(text) != len(pattern):
        return None
    out: List[str] = []
    for ch, want in zip(text, pattern):
        if want == "d":
            if ch.isdigit():
                out.append(ch)
            elif ch in _DIGIT_FIX:
                out.append(_DIGIT_FIX[ch])
            else:
                return None
        else:  # 'L'
            if ch.isalpha():
                out.append(ch)
            elif ch in _LETTER_FIX:
                out.append(_LETTER_FIX[ch])
            else:
                return None
    return "".join(out)


# ===================== Public OCR class =====================
class PlateOCR:
    def __init__(self, langs: List[str], enabled: bool = True):
        self.enabled = enabled
        self.reader = None
        if not enabled:
            log.info("OCR disabled.")
            return
        try:
            import easyocr
            # Force Latin-only — Uzbek plates use Latin script.
            log.info("Loading EasyOCR (en) — first run downloads weights…")
            self.reader = easyocr.Reader(["en"], gpu=False, verbose=False)
            log.info("EasyOCR ready (Latin-only mode for UZ plates).")
        except Exception as e:
            log.warning("EasyOCR load failed (%s). OCR disabled.", e)
            self.reader = None

    def read_plate(self, image: np.ndarray) -> Optional[Tuple[str, float]]:
        """Run OCR on a vehicle crop. Returns (corrected_plate, confidence) or None."""
        if not self.reader:
            return None
        cands = self.read_candidates(image)
        return cands[0] if cands else None

    def read_candidates(self, vehicle_crop: np.ndarray) -> List[Tuple[str, float]]:
        """Return all plate-shaped candidates from a vehicle crop, ranked by score.

        Pipeline:
          1. Localize plate-shaped rectangles inside the vehicle bbox.
          2. For each plate candidate, try 3 preprocessing variants.
          3. Each EasyOCR result is normalized, validated and scored.
          4. Returns aggregated best score per unique plate.
        """
        if not self.reader or vehicle_crop is None or vehicle_crop.size == 0:
            return []

        # Step 1 — find plate sub-regions inside the vehicle
        plate_regions = _find_plate_candidates(vehicle_crop)
        if not plate_regions:
            return []

        best_by_text: dict[str, float] = {}
        # EasyOCR allowlist — restrict to plate chars to reduce hallucinations.
        allowlist = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
        # Collect everything OCR saw (post-normalization) for debug logging.
        all_raw_reads: List[str] = []

        for region in plate_regions:
            variants = _preprocess_variants(region)
            for v in variants:
                try:
                    result = self.reader.readtext(
                        v, detail=1, paragraph=False,
                        allowlist=allowlist,
                        text_threshold=0.5,
                        low_text=0.3,
                        link_threshold=0.4,
                        mag_ratio=1.5,
                    )
                except Exception as e:
                    log.debug("OCR error on variant: %s", e)
                    continue

                # Combine multiple text segments from the same plate
                # (EasyOCR sometimes splits "01A123" + "BC" into two reads)
                segments = []
                for item in result:
                    if len(item) < 3:
                        continue
                    _, text, conf = item[0], item[1], item[2]
                    norm = _normalize(text)
                    if norm:
                        segments.append((norm, float(conf)))
                        all_raw_reads.append(f"{norm}({conf:.2f})")

                # Try each segment alone AND concatenated pairs
                test_strings: List[Tuple[str, float]] = list(segments)
                for i in range(len(segments)):
                    for j in range(i + 1, len(segments)):
                        # both orders
                        a, ca = segments[i]
                        b, cb = segments[j]
                        merged_conf = (ca + cb) / 2
                        test_strings.append((a + b, merged_conf))
                        test_strings.append((b + a, merged_conf))

                for txt, conf in test_strings:
                    fix = _classify_and_fix(txt)
                    if fix is None:
                        continue
                    plate, fmt, quality = fix
                    # Final score combines OCR conf + format quality
                    score = float(conf) * quality
                    # Strict-format reads (uz_old/uz_new) get a small boost
                    if fmt in ("uz_old", "uz_new"):
                        score *= 1.10
                    if plate not in best_by_text or score > best_by_text[plate]:
                        best_by_text[plate] = score

        ranked = sorted(best_by_text.items(), key=lambda kv: kv[1], reverse=True)
        # Debug: if OCR saw text but nothing passed validation, log raw reads.
        if not ranked and all_raw_reads:
            log.info("OCR raw reads (no valid plate match): %s",
                     ", ".join(all_raw_reads[:8]))
        return ranked
