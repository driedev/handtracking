"""
Touchless Human-Computer Interaction System
Using Hand Gesture Recognition with OpenCV, MediaPipe, and PyAutoGUI

Gestures:
  - Index finger only       → Move mouse cursor
  - Thumb + index pinch     → Left click
  - Index + middle fingers  → Scroll
  - Fist                    → Pause cursor movement
  - Open palm               → Idle / reset state

Optional gestures:
  - Index + pinky (horns)   → Right click
"""

import cv2
import mediapipe as mp
import pyautogui
import numpy as np
import time
from collections import deque

# ─────────────────────────────────────────────
# CONFIGURATION
# ─────────────────────────────────────────────

# Camera settings
CAMERA_INDEX = 0          # 0 = default webcam
FRAME_WIDTH  = 640
FRAME_HEIGHT = 480

# Smoothing: how many recent cursor positions to average over
SMOOTHING_BUFFER_SIZE = 6

# Pinch gesture: distance threshold (in normalised units * 1000)
PINCH_THRESHOLD = 35

# Debounce: minimum seconds between successive clicks
CLICK_DEBOUNCE = 0.4

# Scroll sensitivity (pixels per frame when scroll gesture is active)
SCROLL_SPEED = 15

# Volume control: finger-spread ratio thresholds (optional feature)
VOLUME_MIN_DIST = 30
VOLUME_MAX_DIST = 150

# Screen resolution (auto-detected below; override if needed)
SCREEN_W, SCREEN_H = pyautogui.size()

# Camera active region: map only the centre portion to avoid jitter at edges
# These are fractions of the frame (0.0 – 1.0)
ACTIVE_LEFT   = 0.05
ACTIVE_RIGHT  = 0.95
ACTIVE_TOP    = 0.05
ACTIVE_BOTTOM = 0.95

# Disable PyAutoGUI fail-safe (corner-of-screen abort) if you prefer
# pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0          # Remove built-in PyAutoGUI delay


# ─────────────────────────────────────────────
# GESTURE DETECTION HELPERS
# ─────────────────────────────────────────────

def fingers_up(landmarks):
    """
    Returns a list of 5 booleans: [thumb, index, middle, ring, pinky].
    True  = finger is extended (up).
    False = finger is curled (down).

    Landmark indices used:
      Thumb:  tip=4,  ip=3
      Index:  tip=8,  pip=6
      Middle: tip=12, pip=10
      Ring:   tip=16, pip=14
      Pinky:  tip=20, pip=18
    """
    fingers = []

    # Thumb: compare x-coordinates (works for right hand facing camera)
    thumb_tip = landmarks[4]
    thumb_ip  = landmarks[3]
    # If tip is to the LEFT of the IP joint the thumb is "up" for a right hand
    fingers.append(thumb_tip.x < thumb_ip.x)

    # Four fingers: tip y < pip y means finger is extended (higher on screen)
    tip_ids = [8, 12, 16, 20]
    pip_ids = [6, 10, 14, 18]
    for tip, pip in zip(tip_ids, pip_ids):
        fingers.append(landmarks[tip].y < landmarks[pip].y)

    return fingers  # [thumb, index, middle, ring, pinky]


def landmark_distance(lm_a, lm_b, frame_w, frame_h):
    """Pixel distance between two normalised landmarks."""
    ax, ay = int(lm_a.x * frame_w), int(lm_a.y * frame_h)
    bx, by = int(lm_b.x * frame_w), int(lm_b.y * frame_h)
    return np.hypot(ax - bx, ay - by)


def classify_gesture(landmarks, frame_w, frame_h):
    """
    Classify the current hand pose into one of the named gestures.

    Returns a string: one of
        'MOVE', 'CLICK', 'SCROLL', 'PAUSE', 'IDLE',
        'RIGHT_CLICK', 'VOLUME'
    """
    up = fingers_up(landmarks)
    thumb, index, middle, ring, pinky = up

    # Pinch distance (thumb tip ↔ index tip)
    pinch_dist = landmark_distance(
        landmarks[4], landmarks[8], frame_w, frame_h)

    # ── Fist (all fingers curled) ──────────────────────
    if not any(up):
        return 'PAUSE'

    # ── Open palm (all fingers extended) ──────────────
    if all(up):
        return 'IDLE'

    # ── Pinch → Left Click ────────────────────────────
    if pinch_dist < PINCH_THRESHOLD:
        return 'CLICK'

    # ── Scroll: index + middle up, others down ────────
    if index and middle and not ring and not pinky and not thumb:
        return 'SCROLL'

    # ── Right-click: index + pinky (horns), others down
    if index and pinky and not middle and not ring:
        return 'RIGHT_CLICK'

    # ── Move cursor: only index finger up ─────────────
    if index and not middle and not ring and not pinky:
        return 'MOVE'

    # Default fallback
    return 'IDLE'


def map_to_screen(norm_x, norm_y):
    """
    Map a normalised landmark coordinate (0–1) inside the active camera
    region to full-screen pixel coordinates.
    """
    # Clamp to active region
    cx = (norm_x - ACTIVE_LEFT)  / (ACTIVE_RIGHT  - ACTIVE_LEFT)
    cy = (norm_y - ACTIVE_TOP)   / (ACTIVE_BOTTOM - ACTIVE_TOP)
    cx = max(0.0, min(1.0, cx))
    cy = max(0.0, min(1.0, cy))
    # Mirror x (webcam is mirrored)
    cx = 1.0 - cx
    return int(cx * SCREEN_W), int(cy * SCREEN_H)


# ─────────────────────────────────────────────
# SMOOTHING
# ─────────────────────────────────────────────

class CursorSmoother:
    """Exponential moving-average smoother for cursor positions."""

    def __init__(self, buffer_size=SMOOTHING_BUFFER_SIZE):
        self.buf_x = deque(maxlen=buffer_size)
        self.buf_y = deque(maxlen=buffer_size)

    def update(self, x, y):
        self.buf_x.append(x)
        self.buf_y.append(y)

    def get(self):
        if not self.buf_x:
            return 0, 0
        return int(np.mean(self.buf_x)), int(np.mean(self.buf_y))


# ─────────────────────────────────────────────
# OVERLAY DRAWING
# ─────────────────────────────────────────────

# Colour palette
COLOURS = {
    'MOVE':        (0,   220,  0),    # green
    'CLICK':       (0,   100, 255),   # orange
    'SCROLL':      (255, 100,   0),   # blue-ish
    'PAUSE':       (0,   0,   200),   # red
    'IDLE':        (200, 200, 200),   # grey
    'RIGHT_CLICK': (255,   0, 200),   # magenta
    'VOLUME':      (0,   255, 220),   # cyan
}

GESTURE_LABELS = {
    'MOVE':        'MOVE  (index up)',
    'CLICK':       'CLICK  (pinch)',
    'SCROLL':      'SCROLL  (2 fingers)',
    'PAUSE':       'PAUSE  (fist)',
    'IDLE':        'IDLE  (open palm)',
    'RIGHT_CLICK': 'RIGHT CLICK  (horns)',
    'VOLUME':      'VOLUME',
}


def draw_overlay(frame, gesture, screen_xy, pinch_dist, volume_pct=None):
    """Draw gesture label, cursor position, and visual feedback onto the frame."""
    h, w = frame.shape[:2]
    colour = COLOURS.get(gesture, (255, 255, 255))
    label  = GESTURE_LABELS.get(gesture, gesture)

    # Semi-transparent top bar
    overlay = frame.copy()
    cv2.rectangle(overlay, (0, 0), (w, 50), (20, 20, 20), -1)
    cv2.addWeighted(overlay, 0.6, frame, 0.4, 0, frame)

    # Gesture label
    cv2.putText(frame, label, (12, 34),
                cv2.FONT_HERSHEY_DUPLEX, 0.8, colour, 2, cv2.LINE_AA)

    # Screen position
    pos_text = f'Screen: {screen_xy[0]}, {screen_xy[1]}'
    cv2.putText(frame, pos_text, (w - 230, 34),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (180, 180, 180), 1, cv2.LINE_AA)

    # Pinch distance indicator (small bar at bottom)
    bar_max = 120
    bar_len = max(0, min(bar_max, int(pinch_dist)))
    cv2.rectangle(frame, (10, h - 20), (10 + bar_max, h - 10), (60, 60, 60), -1)
    cv2.rectangle(frame, (10, h - 20), (10 + bar_len, h - 10), colour, -1)
    cv2.putText(frame, 'Pinch', (bar_max + 16, h - 10),
                cv2.FONT_HERSHEY_SIMPLEX, 0.4, (150, 150, 150), 1)

    # Volume indicator (optional)
    if volume_pct is not None:
        vol_text = f'Volume: {volume_pct}%'
        cv2.putText(frame, vol_text, (12, h - 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, COLOURS['VOLUME'], 1, cv2.LINE_AA)

    # Active region border (shows the tracking zone)
    tl = (int(w * ACTIVE_LEFT),  int(h * ACTIVE_TOP))
    br = (int(w * ACTIVE_RIGHT), int(h * ACTIVE_BOTTOM))
    cv2.rectangle(frame, tl, br, (80, 80, 80), 1)

    return frame


# ─────────────────────────────────────────────
# VOLUME CONTROL  (optional / platform-specific)
# ─────────────────────────────────────────────

def set_volume_from_distance(dist):
    """
    Map finger spread distance → system volume (0–100 %).
    Requires 'pycaw' on Windows or 'osascript' on macOS.
    Falls back silently on unsupported platforms.
    Returns the computed volume percentage (int) or None.
    """
    pct = int(np.interp(dist, [VOLUME_MIN_DIST, VOLUME_MAX_DIST], [0, 100]))
    pct = max(0, min(100, pct))

    try:
        import platform
        system = platform.system()
        if system == 'Windows':
            from ctypes import cast, POINTER
            from comtypes import CLSCTX_ALL
            from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume
            devices = AudioUtilities.GetSpeakers()
            interface = devices.Activate(IAudioEndpointVolume._iid_,
                                         CLSCTX_ALL, None)
            volume = cast(interface, POINTER(IAudioEndpointVolume))
            volume.SetMasterVolumeLevelScalar(pct / 100.0, None)
        elif system == 'Darwin':  # macOS
            import subprocess
            subprocess.run(['osascript', '-e',
                            f'set volume output volume {pct}'], check=False)
        # Linux: add amixer / pactl support here if needed
    except Exception:
        pass  # Volume control is optional; fail silently

    return pct


# ─────────────────────────────────────────────
# MAIN LOOP
# ─────────────────────────────────────────────

def main():
    # ── MediaPipe Hands setup ─────────────────
    mp_hands   = mp.solutions.hands
    mp_drawing = mp.solutions.drawing_utils
    mp_styles  = mp.solutions.drawing_styles

    hands = mp_hands.Hands(
        static_image_mode=False,
        max_num_hands=1,            # single-hand mode for reliability
        min_detection_confidence=0.7,
        min_tracking_confidence=0.6,
    )

    # ── Webcam setup ──────────────────────────
    cap = cv2.VideoCapture(CAMERA_INDEX)
    cap.set(cv2.CAP_PROP_FRAME_WIDTH,  FRAME_WIDTH)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, FRAME_HEIGHT)

    if not cap.isOpened():
        print("[ERROR] Cannot open webcam. Check CAMERA_INDEX in configuration.")
        return

    # ── State variables ───────────────────────
    smoother          = CursorSmoother()
    last_click_time   = 0.0        # debounce timestamp for left click
    last_rclick_time  = 0.0        # debounce timestamp for right click
    scroll_anchor_y   = None       # y-position where scroll gesture started
    prev_gesture      = 'IDLE'
    volume_pct        = None

    print("[INFO] Gesture control active.  Press 'Q' to quit.")

    while True:
        ret, frame = cap.read()
        if not ret:
            print("[WARN] Frame read failed; skipping.")
            continue

        frame_h, frame_w = frame.shape[:2]

        # Mirror the frame so it feels like a mirror (easier to use)
        frame = cv2.flip(frame, 1)

        # Convert BGR → RGB for MediaPipe
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        rgb.flags.writeable = False
        results = hands.process(rgb)
        rgb.flags.writeable = True

        # ── Default state when no hand is detected ──
        gesture    = 'IDLE'
        screen_xy  = (0, 0)
        pinch_dist = PINCH_THRESHOLD + 10  # show bar as "not pinched"

        if results.multi_hand_landmarks:
            hand_landmarks = results.multi_hand_landmarks[0]
            landmarks      = hand_landmarks.landmark  # list of 21 landmarks

            # Draw MediaPipe skeleton
            mp_drawing.draw_landmarks(
                frame,
                hand_landmarks,
                mp_hands.HAND_CONNECTIONS,
                mp_styles.get_default_hand_landmarks_style(),
                mp_styles.get_default_hand_connections_style(),
            )

            # ── Classify gesture ──────────────────
            pinch_dist = landmark_distance(
                landmarks[4], landmarks[8], frame_w, frame_h)
            gesture = classify_gesture(landmarks, frame_w, frame_h)

            # ── Index finger tip → cursor position ─
            index_tip  = landmarks[8]
            raw_sx, raw_sy = map_to_screen(index_tip.x, index_tip.y)

            # ── Execute gesture actions ───────────
            now = time.time()

            if gesture == 'MOVE':
                smoother.update(raw_sx, raw_sy)
                sx, sy = smoother.get()
                pyautogui.moveTo(sx, sy)
                screen_xy = (sx, sy)
                scroll_anchor_y = None  # reset scroll reference

            elif gesture == 'CLICK':
                smoother.update(raw_sx, raw_sy)
                sx, sy = smoother.get()
                screen_xy = (sx, sy)
                pyautogui.moveTo(sx, sy)
                if now - last_click_time > CLICK_DEBOUNCE:
                    pyautogui.click()
                    last_click_time = now
                scroll_anchor_y = None

            elif gesture == 'RIGHT_CLICK':
                smoother.update(raw_sx, raw_sy)
                sx, sy = smoother.get()
                screen_xy = (sx, sy)
                pyautogui.moveTo(sx, sy)
                if now - last_rclick_time > CLICK_DEBOUNCE:
                    pyautogui.rightClick()
                    last_rclick_time = now
                scroll_anchor_y = None

            elif gesture == 'SCROLL':
                # Use the vertical position of index finger tip to scroll
                # relative to where the scroll gesture started
                current_y = int(index_tip.y * frame_h)
                if scroll_anchor_y is None:
                    scroll_anchor_y = current_y  # capture start position
                delta = scroll_anchor_y - current_y  # positive = up
                scroll_amount = int(delta / frame_h * SCROLL_SPEED * 10)
                if abs(scroll_amount) > 0:
                    pyautogui.scroll(scroll_amount)
                screen_xy = smoother.get()

            elif gesture == 'PAUSE':
                # Fist → freeze cursor, do nothing
                screen_xy = smoother.get()
                scroll_anchor_y = None

            elif gesture == 'IDLE':
                # Open palm → reset state
                scroll_anchor_y = None
                screen_xy = smoother.get()

            # ── Optional volume control ───────────
            # Uncomment if you want thumb-to-pinky spread to control volume:
            # if all(fingers_up(landmarks)):          # open palm gesture
            #     spread = landmark_distance(
            #         landmarks[4], landmarks[20], frame_w, frame_h)
            #     volume_pct = set_volume_from_distance(spread)

            prev_gesture = gesture

        # ── Draw the HUD overlay ──────────────────
        frame = draw_overlay(frame, gesture, screen_xy, pinch_dist, volume_pct)

        # ── Show window ───────────────────────────
        cv2.imshow('Gesture Control  [Q to quit]', frame)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    # ── Cleanup ───────────────────────────────────
    cap.release()
    cv2.destroyAllWindows()
    hands.close()
    print("[INFO] Gesture control stopped.")


if __name__ == '__main__':
    main()
