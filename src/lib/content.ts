// Replace with the real links once releases are hosted.
export const DOWNLOAD_URL = "#download";
export const BUY_URL = "#pricing";

export const VERSION = "0.6";

export const worksWith = [
  "Spotify",
  "Apple Music",
  "YouTube",
  "Claude Code",
  "Codex CLI",
  "Gemini CLI",
  "GitHub Actions",
  "AirPods",
  "iPhone",
];

export type AlertKind =
  | "agentDone"
  | "agentNeeds"
  | "ci"
  | "airpods"
  | "copy"
  | "volume"
  | "away"
  | "call"
  | "download";

export const alertCatalog: {
  kind: AlertKind;
  title: string;
  body: string;
}[] = [
  {
    kind: "agentNeeds",
    title: "Coding agents",
    body: "Claude needs your approval? Answer it right on the notch, then get back to work.",
  },
  {
    kind: "ci",
    title: "Pull request checks",
    body: "A live pill while GitHub CI runs, then Passed or Failed.",
  },
  {
    kind: "away",
    title: "While you were away",
    body: "One summary card when you come back after 10 minutes or more.",
  },
  {
    kind: "copy",
    title: "What you copy",
    body: "The first line of anything you copy, so you know it worked.",
  },
  {
    kind: "airpods",
    title: "Devices",
    body: "AirPods and Bluetooth batteries, and displays as you plug them in.",
  },
  {
    kind: "call",
    title: "Calls",
    body: "Who's calling, with a mute button that's always in reach.",
  },
  {
    kind: "volume",
    title: "Volume and brightness",
    body: "A slim bar under the notch instead of the big system pop-up.",
  },
];

export const moreTabs: { name: string; body: string }[] = [
  { name: "Notes", body: "Record a meeting, your mic and the call, and get a transcript made on the device." },
  { name: "Servers", body: "Watches your sites and servers and tells you the moment one goes down." },
  { name: "Dev Ports", body: "Every dev server and database running on this computer, by project and port." },
  { name: "Stocks", body: "Your watchlist with live prices, and an alert when the market drops sharply." },
  { name: "Display", body: "Extend, mirror or share your screen, change resolution, keep the Mac awake." },
  { name: "Color", body: "Pick a color anywhere on screen and copy it as HEX, RGB or HSL." },
  { name: "Site Stack", body: "What the website in your browser is built with: framework, CMS, hosting." },
  { name: "Activity", body: "Everything NotchAll noticed today, each with a suggested next step." },
];

export const plans: { feature: string; free: string | boolean; pro: string | boolean }[] = [
  { feature: "All tabs except Servers and Stocks", free: true, pro: true },
  { feature: "Servers and Stocks tabs", free: false, pro: true },
  { feature: "Shelf", free: "3 files", pro: "Unlimited" },
  { feature: "Prompter scripts", free: "1", pro: "Unlimited" },
  { feature: "Practice sessions", free: "1 a day", pro: "Unlimited" },
  { feature: "Live interview coach", free: "10 min to try", pro: "Unlimited" },
  { feature: "Notes recording", free: "30 min a month", pro: "Unlimited" },
  { feature: "Answer Claude Code from the notch", free: "Watch only", pro: true },
  { feature: "Glass look, custom size, clipboard history", free: false, pro: true },
];

export const faqs: { q: string; a: string }[] = [
  {
    q: "My screen has no notch. Does it still work?",
    a: "Yes. On Macs without a notch, and on Windows and Linux, NotchAll shows a small floating oval at the top of the screen instead.",
  },
  {
    q: "Which Macs are supported?",
    a: "macOS 13 Ventura or later on Apple Silicon. Meeting transcription in Notes needs macOS 26.",
  },
  {
    q: "What happens when the 14-day trial ends?",
    a: "You continue on Free. Nothing stops working: the Pro-only limits come back, and you can buy Pro whenever you like.",
  },
  {
    q: "Do I need an account?",
    a: "No. Everything runs on your computer. Pro is activated with a license key in Settings, License.",
  },
  {
    q: "Does my data leave my computer?",
    a: "Your files, notes, recordings, clipboard and transcripts stay on your computer. Only features you use reach out: lyrics, stock prices, your Claude usage and license checks.",
  },
  {
    q: "How do updates work?",
    a: "NotchAll checks every 6 hours and installs the update when you quit it. Pro includes a year of updates; after that, the version you have keeps working.",
  },
  {
    q: "What is NotchAll AI?",
    a: "The hosted AI behind the interview coach, an optional subscription. You can use Claude Code or your own API key instead.",
  },
];
