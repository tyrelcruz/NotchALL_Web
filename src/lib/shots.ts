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

export type Moment = { src: string; title: string; body: string; alt: string };

export type Feature = {
  id: string;
  name: string;
  title: string;
  body: string;
  shots: SwitchItem[];
  points: { title: string; body: string }[];
  /** small moments on the closed notch, each shown on its own card under the section */
  moments?: Moment[];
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
      { id: "coach", label: "Live coach", src: "int-coach", video: true, live: "coach", alt: "During a Zoom call, the Prompter opens in Interview mode, hears the interviewer's question and writes the answer under the camera", caption: "It listens, and your answer appears as the question ends." },
      { id: "answer", label: "Your answer", src: "int-coach-live", live: "answer", alt: "The live coach showing the interviewer's question and a suggested answer", caption: "Answers come from your profile: your role, the job description and your notes." },
      { id: "script", label: "Teleprompter", src: "int-prompter-script", live: "prompter", alt: "The teleprompter scrolling a script right under the camera", caption: "Your script scrolls right under the camera, at the pace you set." },
      { id: "practice", label: "Practice", src: "int-practice", live: "practice", alt: "Practice mode with an interviewer asking questions", caption: "Answer out loud, get feedback on what you said, then the next question." },
    ],
    points: [
      { title: "Answers from your background", body: "Add your role, the job description and your notes. The coach uses only those facts." },
      { title: "English, Filipino and Taglish", body: "With Whisper, a free speech model you download once, the interviewer's side is understood in about 100 languages, Taglish included." },
      { title: "Your choice of AI", body: "Use NotchAll AI, your Claude Code login, or your own API key." },
    ],
  },
  {
    id: "meetings",
    name: "Meetings",
    title: "Record the meeting. Get the transcript.",
    body: "Notes records your microphone and the call together, then writes the transcript on your Mac. During a call, the notch shows the meeting app, how long it has run and your mic, and keeps mute one click away.",
    shots: [
      { id: "rec", label: "Recording", src: "int-notes-recording", alt: "Notes recording a meeting with the transcript appearing live", caption: "A live transcript, labelled by who's talking." },
      { id: "saved", label: "Transcript", src: "int-notes-saved", alt: "A saved meeting transcript in Notes", caption: "Every meeting is saved as audio plus a transcript, on your Mac." },
    ],
    points: [
      { title: "Both sides of the call", body: "Your mic and the other people, recorded together." },
      { title: "Written on your Mac", body: "Transcripts are made on the device. Recordings never leave it." },
      { title: "Mute from anywhere", body: "⌃⌥M mutes your microphone in every app at once." },
    ],
    moments: [
      { src: "int-call", title: "On a call", body: "The meeting, how long it's run, and your mic.", alt: "The closed notch during a Zoom call, showing the call time and the microphone" },
      { src: "int-call-muted", title: "Muted", body: "Mute from the notch, in any app.", alt: "The call pill with the microphone muted" },
    ],
  },
  {
    id: "developers",
    name: "Developer tools",
    title: "Your coding agents, at the top of the screen.",
    body: "Follow Claude Code, Codex CLI and Gemini CLI while you work in another window. On Pro, approve or deny Claude Code and Codex CLI commands from the notch. Gemini CLI shows when it is waiting for you, and your CI checks show as they pass.",
    shots: [
      { id: "approve", label: "Approvals", src: "dev-agents", video: true, alt: "Claude Code asks to run the tests, the request is allowed from the notch, and Claude keeps working", caption: "Claude asks, you approve from the notch, and it keeps going." },
      { id: "working", label: "Agents", src: "dev-agents-working", alt: "A Claude Code session with its to-do list, plan limits, cache timer and cost", caption: "What each session is doing, how close you are to your limits, and what it costs today." },
      { id: "servers", label: "Servers", src: "dev-servers", alt: "The Servers tab with the API down and response-time history", caption: "Uptime for your sites, with response-time history and certificate warnings." },
      { id: "ports", label: "Dev Ports", src: "dev-ports", alt: "Dev Ports listing running dev servers and databases", caption: "The dev servers and databases running on this Mac, by project and port." },
      { id: "stack", label: "Site Stack", src: "dev-stack", alt: "Site Stack showing what a website is built with", caption: "What any website is built with, in one click." },
      { id: "system", label: "System", src: "dev-system", alt: "The System tab with CPU, memory, network, temperature and fan", caption: "Live CPU, memory, network, temperature and fan control." },
      { id: "activity", label: "Activity", src: "dev-activity", alt: "The Activity feed with checks, a server alert and an approval", caption: "One feed for everything your Mac noticed today." },
    ],
    points: [
      { title: "Approve from the notch", body: "Answer Claude Code and Codex CLI permission prompts without finding the terminal. Part of Pro." },
      { title: "Cache timer and limits", body: "The prompt-cache countdown, your plan limits and today's cost." },
      { title: "Works with your tools", body: "Claude Code, Codex CLI, Gemini CLI, and GitHub through the gh CLI." },
    ],
    moments: [
      { src: "dev-approve-closed", title: "Allow without opening", body: "A command waits for you. Allow or Deny right there.", alt: "The closed notch asking to approve a Bash command, with Allow and Deny" },
      { src: "dev-needs-you", title: "Needs you", body: "When Claude needs you, the notch says so, whatever app you're in.", alt: "The closed notch flagging that Claude needs you" },
      { src: "dev-ci", title: "CI checks", body: "Your pull request's checks run, then Passed or Failed.", alt: "The closed notch showing a pull request's checks running, 3 of 5" },
      { src: "dev-server-down", title: "Site down", body: "Get an alert when a site goes down.", alt: "The closed notch alerting that the API is down" },
    ],
  },
  {
    id: "everyday",
    name: "Every day",
    title: "Everything else, one glance away.",
    body: "The song that's playing, your AirPods battery, a download finishing, the market dropping. It shows up for a few seconds, then gets out of the way.",
    shots: [
      { id: "music", label: "Now Playing", src: "day-nowplaying", alt: "Now Playing with synced lyrics", caption: "Spotify, Apple Music, YouTube or any player, with lyrics that scroll along." },
      { id: "stocks", label: "Stocks", src: "day-stocks", alt: "The Stocks tab with a watchlist", caption: "Your watchlist, and an alert when a stock or the market drops sharply." },
      { id: "display", label: "Display", src: "day-display", alt: "The Display tab with two displays drawn to scale and Extend or Mirror", caption: "Extend or mirror, change resolution and keep the Mac awake." },
      { id: "color", label: "Color", src: "day-color", alt: "The Color tab with picked colours", caption: "Pick any colour on screen, copy it as HEX, RGB, HSL or Swift, with a contrast grade." },
    ],
    points: [
      { title: "Turn on only what you use", body: "Thirteen tabs. Pin up to seven to the dock." },
      { title: "Every alert can be switched off", body: "Settings, Alerts: one switch each." },
      { title: "Notch or not", body: "No notch, Windows or Linux: a small floating oval does the same job." },
    ],
    moments: [
      { src: "day-songpop", title: "Music island", body: "The notch glows in the album's colour.", alt: "The closed notch with album art and a glow while music plays" },
      { src: "day-airpods", title: "AirPods", body: "Battery the moment they connect.", alt: "AirPods battery on the closed notch" },
      { src: "day-download", title: "Downloads", body: "Progress, then the file, ready to open.", alt: "Download progress on the closed notch" },
      { src: "day-pet", title: "Panda", body: "Lives under the notch, dances to your music.", alt: "A small panda hanging from the closed notch" },
    ],
  },
];

const byId = (id: string) => features.find((f) => f.id === id)!;
const allFeatureMoments = features.flatMap((f) => f.moments ?? []);
const momentBySrc = (src: string) => allFeatureMoments.find((m) => m.src === src)!;

export type UseCase = {
  id: string;
  /** the tab's label */
  tab: string;
  /** the old section anchors (#developers, #share…) that open this tab */
  anchors: string[];
  title: string;
  body: string;
  shots: SwitchItem[];
  points: { title: string; body: string }[];
  links: { slug: string; label: string }[];
  note?: string;
  fullScreen?: boolean;
};

/** The home page's one features section: a tab per kind of person, built from `features` above. */
export const useCases: UseCase[] = (() => {
  const dev = byId("developers");
  const interview = byId("interview");
  const meetings = byId("meetings");
  const share = byId("share");
  const everyday = byId("everyday");
  return [
    {
      id: "developers",
      tab: "Developers",
      anchors: ["developers"],
      title: dev.title,
      body: dev.body,
      shots: dev.shots,
      points: dev.points,
      links: [{ slug: "developer-tools", label: "More about developer tools" }],
    },
    {
      id: "interview",
      tab: "Interviews and meetings",
      anchors: ["interview", "meetings"],
      title: "A coach under the camera. A transcript after.",
      body: "The Prompter keeps your script where your eyes already are, and the live coach suggests answers from your own background. Notes records both sides of the call and writes the transcript on your Mac.",
      shots: [...interview.shots, ...meetings.shots],
      points: [interview.points[0], interview.points[1], meetings.points[1]],
      links: [
        { slug: "interview-coach", label: "More about the interview coach" },
        { slug: "meetings", label: "More about meetings" },
      ],
    },
    {
      id: "share",
      tab: "iPhone",
      anchors: ["share"],
      title: share.title,
      body: share.body,
      shots: share.shots,
      points: share.points,
      links: [{ slug: "share", label: "More about iPhone sharing" }],
      note: share.note,
      fullScreen: share.fullScreen,
    },
    {
      id: "everyday",
      tab: "Every day",
      anchors: ["everyday"],
      title: everyday.title,
      body: everyday.body,
      shots: everyday.shots,
      points: everyday.points,
      links: [{ slug: "music", label: "More about music and lyrics" }],
    },
  ];
})();

/** The home page's row of closed-notch moments: two from each use. */
export const closedMoments: Moment[] = [
  "dev-approve-closed",
  "dev-ci",
  "int-call-muted",
  "day-songpop",
  "day-airpods",
  "day-download",
].map(momentBySrc);
