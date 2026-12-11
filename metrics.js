// Shared by content.js and popup.js. Order = display order.
const METRICS = [
  { key: "playing", label: "Video playing (clock time)", note: "Real time a video was actually playing. Recommended answer." },
  { key: "videoTime", label: "Video playing (video time)", note: "Playing time × playback speed. 1h at 2x counts as 2h." },
  { key: "playingFocused", label: "Playing while tab focused", note: "Stops when you switch to another window or tab." },
  { key: "playingActive", label: "Playing + recent input", note: "Only counts if you moved the mouse/typed on YouTube in the last 5 min." },
  { key: "playingBackground", label: "Playing in hidden tab", note: "Background listening: tab not on screen." },
  { key: "shorts", label: "Shorts playing", note: "Subset of playing time on /shorts." },
  { key: "ads", label: "Ads playing", note: "Subset of playing time spent on ads." },
  { key: "music", label: "YouTube Music playing", note: "Subset of playing time on music.youtube.com." },
  { key: "focused", label: "Tab focused", note: "YouTube was the active tab in the focused window, playing or not." },
  { key: "visible", label: "Tab visible", note: "YouTube tab on screen, even if another window had focus." },
  { key: "open", label: "Tab open (summed per tab)", note: "Every open YouTube tab counts. 3 tabs for 1h = 3h. Biggest, least honest." },
];
