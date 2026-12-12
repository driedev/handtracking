# Touchless Human-Computer Interaction System
### Hand Gesture Recognition with OpenCV · MediaPipe · PyAutoGUI

---

## Gesture Reference

| Gesture | Hand Shape | Action |
|---|---|---|
| **Move** | Index finger only | Moves the mouse cursor |
| **Left Click** | Thumb + index pinch | Clicks (debounced) |
| **Right Click** | Index + pinky (🤘) | Right-clicks (debounced) |
| **Scroll** | Index + middle fingers | Scrolls up/down |
| **Pause** | Fist (all fingers curled) | Freezes cursor |
| **Idle / Reset** | Open palm | Resets state |

---

## Step 1 — Prerequisites

- **Python 3.9 – 3.11** (MediaPipe does not yet support 3.12+)
- A working **webcam**
- pip

Check your Python version:
```bash
python --version
```

---

## Step 2 — Install required libraries

```bash
pip install -r requirements.txt
```

Or install manually:
```bash
pip install opencv-python mediapipe pyautogui numpy
```

### Platform notes

| Platform | Extra step |
|---|---|
| **macOS** | Grant Terminal/your IDE **Camera** and **Accessibility** (mouse control) permissions in *System Settings → Privacy & Security* |
| **Linux** | `sudo apt install python3-tk python3-dev scrot` — PyAutoGUI needs these for screenshots/mouse |
| **Windows** | No extra steps; run as normal user |

### Optional — Volume control (Windows only)
```bash
pip install pycaw comtypes
```
Then uncomment the volume block near the bottom of `gesture_control.py`.

---

## Step 3 — Run the system

```bash
cd gesture_control
python gesture_control.py
```

A window labelled **"Gesture Control [Q to quit]"** will open showing:
- Live webcam feed
- MediaPipe hand skeleton overlay
- Current gesture label (top-left)
- Pinch distance bar (bottom-left)
- Screen cursor coordinates (top-right)

Press **Q** to quit cleanly.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Cannot open webcam` | Change `CAMERA_INDEX = 0` to `1` or `2` in the config block |
| Cursor too jittery | Increase `SMOOTHING_BUFFER_SIZE` (e.g. `10`) |
| Clicks fire too fast | Increase `CLICK_DEBOUNCE` (e.g. `0.8`) |
| Pinch too sensitive | Increase `PINCH_THRESHOLD` (e.g. `45`) |
| Cursor only covers part of screen | Adjust `ACTIVE_LEFT/RIGHT/TOP/BOTTOM` fractions |
| MediaPipe import error | Ensure Python ≤ 3.11; `pip install --upgrade mediapipe` |
| `PyAutoGUI` permission error (macOS) | Enable Accessibility for Terminal in System Settings |

---

## Configuration (top of `gesture_control.py`)

```python
CAMERA_INDEX          = 0      # webcam index
SMOOTHING_BUFFER_SIZE = 6      # larger = smoother but more lag
PINCH_THRESHOLD       = 35     # pixels; lower = harder pinch to click
CLICK_DEBOUNCE        = 0.4    # seconds between clicks
SCROLL_SPEED          = 15     # scroll sensitivity
ACTIVE_LEFT/RIGHT/TOP/BOTTOM   # fraction of frame used as tracking zone
```

---

## Project Structure

```
gesture_control/
├── gesture_control.py   # Main application (all-in-one, modular)
├── requirements.txt     # Python dependencies
└── README.md            # This file
```

---

## How it works (brief)

1. **OpenCV** captures frames from the webcam at 640×480.
2. **MediaPipe Hands** detects 21 3D landmarks on the hand in each frame.
3. `fingers_up()` checks which fingers are extended by comparing tip vs PIP joint positions.
4. `classify_gesture()` maps finger combinations and pinch distance to a gesture name.
5. The index fingertip position is mapped from normalised camera space to full screen coordinates with `map_to_screen()`.
6. A `deque`-based moving-average smoother reduces cursor jitter.
7. **PyAutoGUI** executes the corresponding mouse action.
8. OpenCV draws the skeleton and a HUD overlay on the live feed.
