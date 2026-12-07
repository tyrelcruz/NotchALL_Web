// Replace with the real links once releases are hosted.
export const DOWNLOAD_URL = "#download";
// BUY_URL points at the home page's pricing section so it works from every page.
export const BUY_URL = "/#pricing";

export const VERSION = "0.6";

/**
 * Pro's one-time price in US dollars, shown on the pages and used in structured data.
 * A display value: the real price is whatever the checkout charges, so keep the two in step.
 */
export const PRO_PRICE_USD = "29";

/** What stays local and what goes online. Used by the Privacy band and the home FAQ; keep public/llms.txt in step. */
export const privacy = {
  stays: "Your files, notes, recordings, clipboard and transcripts stay on your computer.",
  online:
    "Features that need the internet use it: lyrics, stock prices, weather, currency rates, your Claude usage, the interview coach, Servers, Site Stack and the optional Whisper speech model download.",
  coach: "The coach sends the interviewer's question and the background you added to the AI you chose.",
  background: "NotchAll also checks for updates and your license in the background.",
};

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
    body: "The meeting app, how long the call has run and your mic, with mute always in reach.",
  },
  {
    kind: "volume",
    title: "Volume and brightness",
    body: "A slim bar under the notch instead of the big system pop-up.",
  },
];

export const moreTabs: { name: string; body: string }[] = [
  { name: "Notes", body: "Record a meeting, your mic and the call, and get a transcript made on the device." },
  { name: "Servers", body: "Watches your sites and servers and alerts you when one goes down." },
  { name: "Dev Ports", body: "The dev servers and databases running on this computer, by project and port." },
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
    a: "You continue on Free. Your data and settings stay, the Free limits apply again, and the Servers and Stocks tabs need Pro. You can buy Pro whenever you like.",
  },
  {
    q: "Do I need an account?",
    a: "No. Your files, recordings and transcripts stay on your computer, and Pro is activated with a license key in Settings, License.",
  },
  {
    q: "Does my data leave my computer?",
    a: `${privacy.stays} ${privacy.online} ${privacy.coach} ${privacy.background}`,
  },
  {
    q: "How do updates work?",
    a: "NotchAll checks every 6 hours and installs the update when you quit it. Pro includes a year of updates; after that, the version you have keeps working.",
  },
  {
    q: "What is NotchAll AI?",
    a: "NotchAll's own hosted AI for the interview coach. You don't need it: you can use your Claude Code login or your own API key instead.",
  },
];

/** The home page's questions: privacy and accounts already have their own band above, so they're left out here. */
export const homePageFaqs = faqs.filter(
  (f) => f.q !== "Does my data leave my computer?" && f.q !== "Do I need an account?",
);
