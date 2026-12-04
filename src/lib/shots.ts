import type { SwitchItem } from "@/components/media/ScreenSwitcher";

// Every picture and video here is a capture of the real NotchAll notch (its own code in demo mode, with sample data).
// Re-capture them with tools/capture when the app changes.

export const heroShots: SwitchItem[] = [
  { id: "home", label: "Now Playing", src: "day-nowplaying", alt: "NotchAll open on Now Playing, with the song, synced lyrics and the calendar" },
  { id: "share", label: "iPhone tap", src: "share-airdrop", video: true, alt: "A photo arriving from an iPhone: a light gathers around the screen and the photo lands on the Shelf" },
  { id: "agents", label: "Claude Code", src: "dev-agents-approve", alt: "Claude Code asking for permission, with Approve and Deny right in the notch" },
  { id: "coach", label: "Interview coach", src: "int-coach-live", alt: "The live interview coach showing the interviewer's question and a suggested answer" },
  { id: "ports", label: "Dev Ports", src: "dev-ports", alt: "Dev Ports listing the dev servers and databases running on the Mac" },
  { id: "stocks", label: "Stocks", src: "day-stocks", alt: "The Stocks tab with a watchlist and live prices" },
];

export type Feature = {
  id: string;
  name: string;
  title: string;
  body: string;
  shots: SwitchItem[];
  points: { title: string; body: string }[];
  note?: string;
  /** show the whole screen instead of only its top (the share light fills the screen) */
  fullScreen?: boolean;
};

export const features: Feature[] = [
  {
    id: "share",
    name: "Share with your iPhone",
    title: "Tap your iPhone. The photo is already on your Mac.",
    body: "Copy photos on your iPhone and touch it to your MacBook. A light gathers around the screen, and the photos land on the Shelf. AirDrop arrives the same way.",
    shots: [
      { id: "tap", label: "iPhone tap", src: "share-airdrop", video: true, alt: "An iPhone tapped to the Mac: the share light gathers and bursts, then the photo lands on the Shelf", caption: "The light follows your iPhone as it comes close, and bursts when it touches." },
      { id: "airdrop", label: "AirDrop", src: "share-airdrop-closed", video: true, alt: "An AirDrop arriving while the notch is closed: the light bursts, the notch says Received 1 photo, then the Shelf opens", caption: "AirDrop plays the same light, says what arrived, then opens the Shelf." },
      { id: "shelf", label: "On the Shelf", src: "share-shelf", alt: "The Shelf holding the received photo, files and clipboard history", caption: "Everything lands on the Shelf. Drag it out anywhere, or send it back to your iPhone." },
    ],
    points: [
      { title: "Receive by touch", body: "Copy on your iPhone, touch it to the Mac. No menus, no picking a device." },
      { title: "AirDrop lands here too", body: "Files that arrive by AirDrop play the light and wait on the Shelf." },
      { title: "Send back", body: "Right-click a file on the Shelf and choose Send to iPhone." },
    ],
    note: "iPhone sharing and AirDrop are Mac only.",
    fullScreen: true,
  },
  {
    id: "interview",
    name: "Interview coach",
    title: "Your notes and a coach, right under the camera.",
    body: "The Prompter keeps your script where your eyes already are, so you look at people while you read. In a live interview, the coach hears the question and suggests an answer from your own background.",
    shots: [
      { id: "coach", label: "Live coach", src: "int-coach", video: true, alt: "During a Zoom call, the Prompter opens in Interview mode, hears the interviewer's question and writes the answer under the camera", caption: "It listens, and your answer appears as the question ends." },
      { id: "answer", label: "Your answer", src: "int-coach-live", alt: "The live coach showing the interviewer's question and a suggested answer", caption: "Answers come from your profile: your role, the job description and your notes." },
      { id: "script", label: "Teleprompter", src: "int-prompter-script", alt: "The teleprompter scrolling a script right under the camera", caption: "Your script scrolls right under the camera, at the pace you set." },
      { id: "practice", label: "Practice", src: "int-practice", alt: "Practice mode with an interviewer asking questions", caption: "Answer out loud, get feedback on what you said, then the next question." },
    ],
    points: [
      { title: "Answers from your background", body: "Add your role, the job description and your notes. The coach uses only those facts." },
      { title: "English, Filipino and Taglish", body: "The interviewer's side is understood in about 100 languages, Taglish included." },
      { title: "Your choice of AI", body: "Use NotchAll AI, your Claude Code login, or your own API key." },
    ],
  },
  {
    id: "meetings",
    name: "Meetings",
    title: "Record the meeting. Get the transcript.",
    body: "Notes records your microphone and the call together, then writes the transcript on your Mac. During any call, the notch shows who's on and keeps mute one click away.",
    shots: [
      { id: "rec", label: "Recording", src: "int-notes-recording", alt: "Notes recording a meeting with the transcript appearing live", caption: "A live transcript, labelled by who's talking." },
      { id: "saved", label: "Transcript", src: "int-notes-saved", alt: "A saved meeting transcript in Notes", caption: "Every meeting is saved as audio plus a transcript, on your Mac." },
      { id: "call", label: "On a call", src: "int-call", alt: "The closed notch during a call, with a mute switch", caption: "On a call, the notch shows the meeting, how long it's run, and a one-click mute." },
      { id: "muted", label: "Muted", src: "int-call-muted", alt: "The call pill with the microphone muted", caption: "Mute from the notch, in any app." },
    ],
    points: [
      { title: "Both sides of the call", body: "Your mic and the other people, recorded together." },
      { title: "Written on your Mac", body: "Transcripts are made on the device. Recordings never leave it." },
      { title: "Mute from anywhere", body: "⌃⌥M mutes your microphone in every app at once." },
    ],
  },
  {
    id: "developers",
    name: "Developer tools",
    title: "Your coding agents, at the top of the screen.",
    body: "Follow Claude Code, Codex CLI and Gemini CLI while you work in another window. Approve a command, answer a question, and see your CI pass, without switching apps.",
    shots: [
      { id: "approve", label: "Approvals", src: "dev-agents", video: true, alt: "Claude Code asks to run the tests, the request is allowed from the notch, and Claude keeps working", caption: "Claude asks, you approve from the notch, and it keeps going." },
      { id: "working", label: "Agents", src: "dev-agents-working", alt: "A Claude Code session with its to-do list, plan limits, cache timer and cost", caption: "What each session is doing, how close you are to your limits, and what it costs today." },
      { id: "needs", label: "Needs you", src: "dev-needs-you", alt: "The closed notch flagging that Claude needs you", caption: "When Claude needs you, the notch tells you, whatever app you're in." },
      { id: "ci", label: "CI checks", src: "dev-ci", alt: "The closed notch showing a pull request's checks running, 3 of 5", caption: "Watch your pull request's checks run, then Passed or Failed." },
      { id: "servers", label: "Servers", src: "dev-servers", alt: "The Servers tab with the API down and response-time history", caption: "Uptime for your sites, with response-time history and certificate warnings." },
      { id: "down", label: "Site down", src: "dev-server-down", alt: "The closed notch alerting that the API is down", caption: "Know the second a site goes down." },
      { id: "ports", label: "Dev Ports", src: "dev-ports", alt: "Dev Ports listing running dev servers and databases", caption: "Every dev server and database on this Mac, by project and port." },
      { id: "stack", label: "Site Stack", src: "dev-stack", alt: "Site Stack showing what a website is built with", caption: "What any website is built with, in one click." },
      { id: "system", label: "System", src: "dev-system", alt: "The System tab with CPU, memory, network, temperature and fan", caption: "Live CPU, memory, network, temperature and fan control." },
      { id: "activity", label: "Activity", src: "dev-activity", alt: "The Activity feed with checks, a server alert and an approval", caption: "One feed for everything your Mac noticed today." },
    ],
    points: [
      { title: "Approve from the notch", body: "Answer permission prompts and questions without finding the terminal." },
      { title: "Cache timer and limits", body: "The prompt-cache countdown, your plan limits and today's cost." },
      { title: "Works with your tools", body: "Claude Code, Codex CLI, Gemini CLI, and GitHub through the gh CLI." },
    ],
  },
  {
    id: "everyday",
    name: "Every day",
    title: "Everything else, one glance away.",
    body: "The song that's playing, your AirPods battery, a download finishing, the market dropping. It shows up for a few seconds, then gets out of the way.",
    shots: [
      { id: "music", label: "Now Playing", src: "day-nowplaying", alt: "Now Playing with synced lyrics", caption: "Spotify, Apple Music, YouTube or any player, with lyrics that scroll along." },
      { id: "pop", label: "Music island", src: "day-songpop", alt: "The closed notch with album art and a glow while music plays", caption: "While music plays, the notch glows in the album's colour." },
      { id: "airpods", label: "AirPods", src: "day-airpods", alt: "AirPods battery on the closed notch", caption: "Your AirPods' battery the moment they connect." },
      { id: "volume", label: "Volume", src: "day-volume", alt: "A slim volume bar on the notch", caption: "A slim bar in the notch instead of the big system pop-up." },
      { id: "download", label: "Downloads", src: "day-download", alt: "Download progress on the closed notch", caption: "Download progress, then the file, ready to open." },
      { id: "stocks", label: "Stocks", src: "day-stocks", alt: "The Stocks tab with a watchlist", caption: "Your watchlist, and an alert when a stock or the market drops sharply." },
      { id: "display", label: "Display", src: "day-display", alt: "The Display tab with two displays drawn to scale and Extend or Mirror", caption: "Extend or mirror, change resolution and keep the Mac awake." },
      { id: "color", label: "Color", src: "day-color", alt: "The Color tab with picked colours", caption: "Pick any colour on screen, copy it as HEX, RGB, HSL or Swift, with a contrast grade." },
      { id: "pet", label: "Panda", src: "day-pet", alt: "A small panda hanging from the closed notch, dancing to the music", caption: "A tiny panda lives under the notch, and dances when music plays." },
    ],
    points: [
      { title: "Turn on only what you use", body: "Thirteen tabs. Pin up to seven to the dock." },
      { title: "Every alert can be switched off", body: "Settings, Alerts: one switch each." },
      { title: "Notch or not", body: "No notch, Windows or Linux: a small floating oval does the same job." },
    ],
  },
];
