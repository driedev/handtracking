/**
 * i18n.ts — EN / FIL translations
 */

export type Lang = "EN" | "FIL";

export interface T {
  appName: string; appSubtitle: string; splashTitle: string; splashDesc: string;
  startBtn: string; startHint: string; cameraFeed: string; virtualScreen: string;
  gestureHud: string; stats: string; log: string; settings: string; tutorial: string;
  notStarted: string; initialising: string; tracking: string; error: string;
  live: string; landmarks: string; cpuDelegate: string; cursorFollows: string;
  loadingModel: string; loadingHint: string; activeGesture: string; pinchDist: string;
  clickThreshold: string; sessionStats: string; framesProc: string; estFps: string;
  gestureGuide: string; soundFeedback: string; sensitivity: string; swipeThresh: string;
  smoothing: string; scrollSpd: string; language: string; exportCSV: string;
  clearHistory: string; gestureHistory: string; noHistory: string; tutorialTitle: string;
  tutorialStart: string; tutorialNext: string; tutorialDone: string; tutorialSkip: string;
  tryThis: string; detected: string; gestureStats: string; totalGestures: string;
  sessionTime: string; shortcuts: string; mappedTo: string; retryBtn: string;
  cameraError: string; cameraErrorMsg: string; record: string; stop: string;
  replay: string; recording: string; replaying: string;
  handConfidence: string; dwellClick: string; dwellTime: string; dwellTip: string;
}

const EN: T = {
  appName: "GestureControl", appSubtitle: "MediaPipe · Hand Landmarker",
  splashTitle: "Touchless Gesture Control",
  splashDesc: "Control your computer with hand gestures — powered by MediaPipe AI running 100% in your browser. Private & real-time.",
  startBtn: "Enable Camera & Start",
  startHint: "Chrome / Edge recommended · Good lighting needed · Camera access required",
  cameraFeed: "Camera Feed", virtualScreen: "Virtual Screen", gestureHud: "Gesture HUD",
  stats: "Statistics", log: "History Log", settings: "Settings", tutorial: "Tutorial",
  notStarted: "Not started", initialising: "Initialising", tracking: "Tracking", error: "Error",
  live: "LIVE", landmarks: "21 landmarks", cpuDelegate: "MediaPipe · CPU delegate",
  cursorFollows: "Virtual cursor follows your index finger",
  loadingModel: "Loading AI model…", loadingHint: "~10 MB, first load only",
  activeGesture: "Active Gesture", pinchDist: "Pinch distance",
  clickThreshold: "Click threshold at 55 units",
  sessionStats: "Session Stats", framesProc: "Frames processed", estFps: "Est. FPS",
  gestureGuide: "Gesture Guide", soundFeedback: "Sound Feedback", sensitivity: "Sensitivity",
  swipeThresh: "Swipe Sensitivity", smoothing: "Cursor Smoothing", scrollSpd: "Scroll Speed",
  language: "Language", exportCSV: "Export Session as CSV", clearHistory: "Clear History",
  gestureHistory: "Gesture History", noHistory: "No gestures recorded yet.",
  tutorialTitle: "Gesture Tutorial", tutorialStart: "Start Tutorial",
  tutorialNext: "Next", tutorialDone: "Done", tutorialSkip: "Skip",
  tryThis: "Try this gesture:", detected: "Detected!",
  gestureStats: "Gesture Counts", totalGestures: "Total Gestures", sessionTime: "Session Time",
  shortcuts: "Shortcut Mapping", mappedTo: "mapped to", retryBtn: "Try Again",
  cameraError: "Camera Error", cameraErrorMsg: "Could not access the camera.",
  record: "Record", stop: "Stop", replay: "Replay", recording: "Recording…", replaying: "Replaying…",
  handConfidence: "Hand Confidence", dwellClick: "Dwell Click", dwellTime: "Dwell Time", dwellTip: "Hold cursor still over an icon to auto-click",
};

const FIL: T = {
  appName: "GestureControl", appSubtitle: "MediaPipe · Hand Landmarker",
  splashTitle: "Touchless na Kontrol sa Kilos",
  splashDesc: "Kontrolin ang iyong computer gamit ang mga kilos ng kamay — pinapagana ng MediaPipe AI na tumatakbo 100% sa iyong browser. Pribado at real-time.",
  startBtn: "I-enable ang Camera at Simulan",
  startHint: "Inirerekomenda ang Chrome / Edge · Kailangan ng maliwanag na lugar · Kailangan ng access sa camera",
  cameraFeed: "Camera Feed", virtualScreen: "Virtual Screen", gestureHud: "Gesture HUD",
  stats: "Istatistika", log: "History Log", settings: "Mga Setting", tutorial: "Tutorial",
  notStarted: "Hindi pa sinimulan", initialising: "Nag-iinisyal", tracking: "Sinusubaybayan", error: "Error",
  live: "LIVE", landmarks: "21 na landmark", cpuDelegate: "MediaPipe · CPU delegate",
  cursorFollows: "Ang virtual cursor ay sumusunod sa iyong index finger",
  loadingModel: "Naglo-load ng AI model…", loadingHint: "~10 MB, unang load lang",
  activeGesture: "Kasalukuyang Kilos", pinchDist: "Distansya ng pinch",
  clickThreshold: "Threshold ng click sa 55 unit",
  sessionStats: "Stats ng Session", framesProc: "Frames na naproseso", estFps: "Tinatayang FPS",
  gestureGuide: "Gabay sa Kilos", soundFeedback: "Tunog na Feedback", sensitivity: "Sensitivity",
  swipeThresh: "Sensitivity ng Swipe", smoothing: "Smoothing ng Cursor", scrollSpd: "Bilis ng Scroll",
  language: "Wika", exportCSV: "I-export ang Session bilang CSV", clearHistory: "Burahin ang History",
  gestureHistory: "History ng Kilos", noHistory: "Wala pang naitala na kilos.",
  tutorialTitle: "Tutorial sa Kilos", tutorialStart: "Simulan ang Tutorial",
  tutorialNext: "Susunod", tutorialDone: "Tapos", tutorialSkip: "Laktawan",
  tryThis: "Subukan ang kilos na ito:", detected: "Natukoy!",
  gestureStats: "Bilang ng Kilos", totalGestures: "Kabuuang Kilos", sessionTime: "Oras ng Session",
  shortcuts: "Shortcut Mapping", mappedTo: "naka-map sa", retryBtn: "Subukan Muli",
  cameraError: "Error sa Camera", cameraErrorMsg: "Hindi ma-access ang camera.",
  record: "I-record", stop: "Itigil", replay: "I-replay", recording: "Nagre-record…", replaying: "Nagre-replay…",
  handConfidence: "Kumpiyansa ng Kamay", dwellClick: "Dwell Click", dwellTime: "Oras ng Dwell", dwellTip: "Huwag gumalaw sa icon para mag-auto-click",
};

const translations: Record<Lang, T> = { EN, FIL };

export function t(lang: Lang): T { return translations[lang]; }
