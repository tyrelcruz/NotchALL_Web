import type { SwitchItem } from "@/components/media/ScreenSwitcher";
import { features, heroShots, type Moment } from "@/lib/shots";
import { faqs as homeFaqs, plans } from "@/lib/content";

// The feature landing pages under /features/*. Every claim here comes from content.ts, shots.ts or the app's README
// and source. Captures are looked up in shots.ts by file name, so their alt text and captions stay in one place.

export type Block = { title: string; body: string };
export type Section = { heading: string; intro?: string; blocks: Block[] };
export type Faq = { q: string; a: string };
export type PlanRow = (typeof plans)[number];

export type FeaturePage = {
  slug: string;
  /** Short name, for breadcrumbs, links and the eyebrow over the H1. */
  name: string;
  /** One line for the cards that link to this page from the other pages. */
  blurb: string;
  /** Page title without the site name (the root layout's template adds " | NotchAll"). */
  title: string;
  description: string;
  h1: string;
  lede: string;
  /** The open notch, behind tabs. */
  shots: SwitchItem[];
  /** Show only the notch (off for the share light, which runs around the screen's edges). */
  focus: boolean;
  /** Small moments on the closed notch, one card each. */
  moments?: { heading: string; items: Moment[] };
  sections: Section[];
  /** Set-up steps, in order. */
  setup?: { heading: string; steps: string[] };
  /** What you need: system, permissions. */
  needs: string[];
  /** Rows from the Free and Pro table that matter for this feature. */
  plan: PlanRow[];
  privacy: string;
  /** A link to a related page, with a sentence that leads to it. */
  crossLink?: { text: string; label: string; slug: string };
  faqs: Faq[];
};

const allShots: SwitchItem[] = [...features.flatMap((f) => f.shots), ...heroShots];
const allMoments: Moment[] = features.flatMap((f) => f.moments ?? []);

/** A capture from shots.ts by its file name, with an optional new tab label. */
function shot(src: string, label?: string): SwitchItem {
  const s = allShots.find((x) => x.src === src);
  if (!s) throw new Error(`No capture named ${src} in shots.ts`);
  return { ...s, id: src, label: label ?? s.label };
}

function moment(src: string): Moment {
  const m = allMoments.find((x) => x.src === src);
  if (!m) throw new Error(`No moment named ${src} in shots.ts`);
  return m;
}

function planRows(...names: string[]): PlanRow[] {
  return names.map((n) => {
    const row = plans.find((p) => p.feature === n);
    if (!row) throw new Error(`No plan row named ${n} in content.ts`);
    return row;
  });
}

const TRIAL = "Every install starts with 14 days of Pro, then continues on Free.";

export const featurePages: FeaturePage[] = [
  {
    slug: "share",
    name: "iPhone sharing",
    blurb: "Touch your iPhone to your MacBook and the photos land on a shelf under the notch.",
    title: "Share photos from iPhone to Mac with a tap",
    description:
      "Copy photos on your iPhone and touch it to your MacBook. They land on a shelf under the notch, with AirDrop files too. Drag them out anywhere.",
    h1: "Share photos from your iPhone to your Mac with a tap",
    lede: "Copy photos on your iPhone and touch it to your MacBook. They land on the Shelf under the notch, ready to drag into any app. Files sent by AirDrop arrive the same way.",
    shots: [shot("share-airdrop"), shot("share-airdrop-closed"), shot("share-shelf")],
    focus: false,
    sections: [
      {
        heading: "How to get photos from your iPhone to your Mac",
        intro: "No menus and no device to pick. You copy, you touch, and the photos are on your Mac.",
        blocks: [
          { title: "Copy on your iPhone", body: "Copy one or more photos on your iPhone, the way you would to paste them anywhere." },
          { title: "Touch it to your MacBook", body: "A light gathers around the screen as your iPhone comes close, and bursts when it touches." },
          { title: "The photos land on the Shelf", body: "Drag them into a message, a document or a folder, or leave them on the Shelf for later." },
        ],
      },
      {
        heading: "AirDrop to your Mac lands here too",
        blocks: [
          {
            title: "The same light, even with the notch closed",
            body: "Files that arrive by AirDrop play the same light. The closed notch says what arrived, for example Received 1 photo, then the Shelf opens.",
          },
          { title: "Send files from your Mac to your iPhone", body: "Right-click a file on the Shelf and choose Send to iPhone (AirDrop)." },
        ],
      },
      {
        heading: "A drag and drop file shelf in the notch",
        blocks: [
          { title: "Drop files on the notch", body: "Drag a file onto the notch to keep it handy, then drag it out anywhere when you need it." },
          { title: "More than files", body: "The Shelf also holds text from images, a color picker and photos from your iPhone. Clipboard history is part of Pro." },
        ],
      },
    ],
    needs: [
      "A Mac with macOS 13 Ventura or later on Apple Silicon. iPhone sharing and AirDrop are Mac only.",
      "Bluetooth permission, to receive from your iPhone by touch.",
      "Full Disk Access (optional), for photos copied on your iPhone.",
      "macOS asks for each permission only when you first use the feature.",
    ],
    plan: planRows("Shelf", "Glass look, custom size, clipboard history"),
    privacy: "Files on the Shelf stay on your computer.",
    faqs: [
      {
        q: "How do I get photos from my iPhone to my Mac quickly?",
        a: "Copy the photos on your iPhone and touch it to your MacBook. A light shows they are coming, and they land on the Shelf under the notch.",
      },
      {
        q: "Does AirDrop work with it?",
        a: "Yes. Files that arrive by AirDrop play the same light, the notch says what arrived, and the Shelf opens with them.",
      },
      { q: "Can I send files back to my iPhone?", a: "Yes. Right-click a file on the Shelf and choose Send to iPhone (AirDrop)." },
      {
        q: "Which permissions does it need?",
        a: "Bluetooth, to receive from your iPhone by touch. Full Disk Access is optional and lets NotchAll pick up photos copied on your iPhone. macOS asks only when you first use the feature.",
      },
      { q: "How many files can the Shelf hold?", a: `3 files on Free, and as many as you like on Pro. ${TRIAL}` },
      { q: "Does it work on Windows or Linux?", a: "No. iPhone sharing and AirDrop are Mac only." },
    ],
  },
  {
    slug: "interview-coach",
    name: "Interview coach",
    blurb: "A teleprompter under your camera and a coach that suggests answers from your own background.",
    title: "Teleprompter and AI interview coach for Mac",
    description:
      "A teleprompter right under your camera, and a live coach that suggests answers from your own background. Filipino and Taglish work with a free speech model.",
    h1: "A teleprompter and interview coach right under your camera",
    lede: "The Prompter scrolls your script right under the camera, so you look at people while you read. In a live interview, the coach hears the question and suggests an answer from your own background.",
    shots: [
      shot("int-coach"),
      shot("int-coach-live"),
      shot("int-prompter-script"),
      shot("int-practice"),
    ],
    focus: true,
    sections: [
      {
        heading: "A teleprompter under your webcam",
        blocks: [
          {
            title: "Your script, where your eyes already are",
            body: "The Prompter scrolls your script right under the camera at the pace you set. You read your notes on a video call and still look at the people you're talking to.",
          },
        ],
      },
      {
        heading: "A live interview coach",
        intro: "It works from what you tell it about yourself, so the answers stay about your own experience.",
        blocks: [
          { title: "Answers as the question ends", body: "During a call, the coach hears the interviewer's question and suggests an answer as the question ends." },
          {
            title: "From your own background",
            body: "Add your role, the job description and your notes. The coach uses only those facts.",
          },
          {
            title: "Practice before the real one",
            body: "In practice mode an interviewer asks questions and you answer out loud. You get feedback on what you said, then the next question comes.",
          },
        ],
      },
      {
        heading: "Languages and AI",
        blocks: [
          {
            title: "English, Filipino and Taglish",
            body: "Filipino, Taglish and about 100 other languages use Whisper, a free speech model you download once in Settings, Transcription (about 550 MB). It runs on your Mac. Without it, the Mac's speech engine handles one language at a time.",
          },
          { title: "Your choice of AI", body: "Use NotchAll AI, your Claude Code login, or your own API key." },
        ],
      },
    ],
    needs: [
      "The Prompter runs on macOS 13 Ventura or later on Apple Silicon.",
      "The live coach and practice mode need macOS 26.",
      "Microphone permission, for practice mode and the Prompter's voice mode.",
      "One AI: NotchAll AI, your Claude Code login, or your own API key.",
      "For Filipino, Taglish and about 100 other languages: Whisper, a free speech model you download once in Settings, Transcription (about 550 MB). It runs on your Mac.",
    ],
    plan: planRows("Prompter scripts", "Practice sessions", "Live interview coach"),
    privacy:
      "The coach sends the interviewer's question, with the background you added, to the AI you chose. In practice mode, the transcript of your answer is sent too, for feedback. Call audio stays in a temporary folder on your Mac and is deleted when the session ends.",
    crossLink: { text: "Want a record of the whole call instead?", label: "Record meetings with on-device transcripts", slug: "meetings" },
    faqs: [
      {
        q: "Where does the coach get its answers?",
        a: "Only from what you add: your role, the job description and your notes. When the interviewer's question ends, it suggests an answer from those facts.",
      },
      {
        q: "Does it work in Filipino or Taglish?",
        a: "Yes, with Whisper. Filipino, Taglish and about 100 other languages use Whisper, a free speech model you download once in Settings, Transcription (about 550 MB). It runs on your Mac. Without it, the Mac's speech engine handles one language at a time.",
      },
      {
        q: "Can I practise before the interview?",
        a: "Yes. In practice mode an interviewer asks questions, you answer out loud, and you get feedback on what you said before the next question.",
      },
      {
        q: "Do I need an API key?",
        a: "No. You can use NotchAll AI or the Claude Code login you already have. Your own API key works too.",
      },
      { q: "Which macOS do I need?", a: "The Prompter runs on macOS 13 or later. The live coach and practice mode need macOS 26." },
      {
        q: "What can I use for free?",
        a: `1 Prompter script, 1 practice session a day and 10 minutes of the live coach. Pro makes all three unlimited. ${TRIAL}`,
      },
    ],
  },
  {
    slug: "meetings",
    name: "Meetings",
    blurb: "Record your mic and the call together, and get a transcript made on your Mac.",
    title: "Meeting recorder with on-device transcripts",
    description:
      "Record your mic and the call together, then get a transcript made on your Mac. Recordings never leave it. Mute your mic in every app with one shortcut.",
    h1: "Record the meeting and get the transcript on your Mac",
    lede: "Notes records your microphone and the other people on the call together, then writes the transcript on your Mac. Recordings never leave it. During any call, mute is one click away.",
    shots: [shot("int-notes-recording"), shot("int-notes-saved")],
    focus: true,
    moments: { heading: "Your call on the closed notch", items: [moment("int-call"), moment("int-call-muted")] },
    sections: [
      {
        heading: "Record meetings and transcribe them on your Mac",
        blocks: [
          { title: "Both sides of the call", body: "Notes records your microphone and the other people together, in one recording." },
          { title: "A live transcript", body: "The transcript appears while you talk, labelled by who's speaking: You for your side and Call for everyone else." },
          { title: "Written on your Mac", body: "Transcripts are made on the device, and recordings never leave it." },
          {
            title: "Saved where you can find it",
            body: "Each meeting is saved as an .m4a recording and an .md transcript in Documents, NotchAll Recordings. You can choose another folder in Settings, Transcription.",
          },
        ],
      },
      {
        heading: "On a call, and a mute shortcut for every app",
        blocks: [
          {
            title: "The call on the notch",
            body: "The closed notch shows the meeting app, how long the call has run and your mic. It recognises Zoom, Teams, Slack, FaceTime, Webex, WhatsApp and Discord.",
          },
          { title: "Mute from anywhere", body: "⌃⌥M mutes your microphone in every app at once." },
        ],
      },
    ],
    needs: [
      "A Mac with macOS 26, for Notes recording and transcription.",
      "Microphone permission, asked the first time you record.",
    ],
    plan: planRows("Notes recording"),
    privacy: "Recordings and transcripts stay on your computer.",
    crossLink: { text: "Preparing for an interview?", label: "Try the teleprompter and interview coach", slug: "interview-coach" },
    faqs: [
      { q: "Does the audio go to the cloud?", a: "No. Transcripts are made on your Mac, and recordings never leave it." },
      {
        q: "Where are recordings saved?",
        a: "In Documents, NotchAll Recordings: an .m4a recording and an .md transcript for each meeting. You can choose another folder in Settings, Transcription.",
      },
      { q: "Does it record the other people too?", a: "Yes. Notes records your microphone and the call together, and labels the transcript You and Call." },
      { q: "Which call apps does the notch recognise?", a: "Zoom, Teams, Slack, FaceTime, Webex, WhatsApp and Discord." },
      { q: "How do I mute my microphone in every app?", a: "Press ⌃⌥M. It mutes your microphone in every app at once, and the call on the notch shows it's muted." },
      { q: "How much can I record for free?", a: `30 minutes a month. Pro is unlimited. ${TRIAL}` },
    ],
  },
  {
    slug: "developer-tools",
    name: "Developer tools",
    blurb: "Approve Claude Code from the notch, follow Codex CLI and Gemini CLI, and watch your CI checks.",
    title: "Claude Code notifications and approvals on Mac",
    description:
      "Approve Claude Code commands from the notch, follow Codex CLI and Gemini CLI, see the cache timer and plan limits, and watch your GitHub CI checks pass.",
    h1: "Follow and approve your coding agents from the notch",
    lede: "Follow Claude Code, Codex CLI and Gemini CLI while you work in another window. Approve or deny Claude Code and Codex CLI commands, and watch your pull request checks pass, without switching apps.",
    shots: [
      shot("dev-agents"),
      shot("dev-agents-approve", "Permission"),
      shot("dev-agents-working"),
      shot("dev-ports"),
      shot("dev-servers"),
      shot("dev-stack"),
      shot("dev-system"),
      shot("dev-activity"),
    ],
    focus: true,
    moments: {
      heading: "Alerts on the closed notch",
      items: [moment("dev-approve-closed"), moment("dev-needs-you"), moment("dev-ci"), moment("dev-server-down")],
    },
    sections: [
      {
        heading: "Claude Code, Codex CLI and Gemini CLI",
        blocks: [
          {
            title: "Every session in one tab",
            body: "The Agents tab follows your Claude Code, Codex CLI and Gemini CLI sessions and shows what each one is doing right now. Claude Code sessions also show their to-do list.",
          },
          {
            title: "Approve from the notch",
            body: "Allow or deny Claude Code and Codex CLI commands, and answer Claude's questions, right on the closed notch without finding the terminal. Gemini CLI shows when it is waiting for you. Free lets you watch. Answering is part of Pro.",
          },
          {
            title: "Needs you, Done and Stopped",
            body: "When Claude needs you, the notch says so, whatever app you're in. It also tells you when a session is done or has stopped.",
          },
          {
            title: "Cache timer and limits",
            body: "The prompt-cache countdown, your plan limits and today's cost, with a warning when a Claude plan becomes inactive.",
          },
        ],
      },
      {
        heading: "Pull request checks, dev ports and uptime",
        blocks: [
          {
            title: "GitHub Actions checks",
            body: "A live pill while a pull request's CI runs, then Passed or Failed. It works through the GitHub CLI.",
          },
          {
            title: "Dev Ports",
            body: "The dev servers and databases running on this Mac, by project and port. Open one, copy its URL or stop it, and get an alert when one stops on its own.",
          },
          {
            title: "Servers (Pro)",
            body: "Uptime for your sites, with response-time history and certificate warnings, and an alert when a site goes down. Checks run as often as every 10 seconds.",
          },
        ],
      },
      {
        heading: "And the rest of your Mac",
        blocks: [
          { title: "Site Stack", body: "What the website in your browser is built with: framework, CMS, hosting and analytics." },
          { title: "System", body: "Live CPU, memory, network and temperature, with fan control." },
          { title: "Activity", body: "One feed for everything NotchAll noticed today, each with a suggested next step." },
        ],
      },
    ],
    setup: {
      heading: "Set it up",
      steps: [
        "Open Settings, Coding agents. Check that Claude Code is on and the account shows Hooks.",
        "For pull request checks, install the GitHub CLI and run gh auth login once.",
      ],
    },
    needs: [
      "Claude Code for the Agents tab. Codex CLI and Gemini CLI are followed too.",
      "The GitHub CLI, signed in with gh auth login, for pull request checks.",
      "macOS 13 Ventura or later on Apple Silicon.",
    ],
    plan: planRows("Answer Claude Code from the notch", "Servers and Stocks tabs"),
    privacy: "Claude usage is checked with Anthropic using your existing Claude Code login.",
    faqs: [
      {
        q: "Can I approve Claude Code permission prompts without the terminal?",
        a: "Yes, on Pro. Allow or deny the command, or answer Claude's question, right on the notch. On Free you can watch the prompt arrive.",
      },
      {
        q: "Will it tell me when Claude Code is done?",
        a: "Yes. The notch says Done, Needs you or Stopped, whatever app you're in.",
      },
      {
        q: "Which coding agents does it follow?",
        a: "Claude Code, Codex CLI and Gemini CLI. On Pro you can approve Claude Code and Codex CLI commands from the notch. For Gemini CLI, the notch shows when it is waiting for you.",
      },
      {
        q: "Claude approvals don't appear. What do I check?",
        a: "Open Settings, Coding agents. Make sure Claude Code is on and the account shows Hooks.",
      },
      {
        q: "How do pull request checks work?",
        a: "Through the GitHub CLI. Install it and run gh auth login once. The notch shows a live pill while CI runs, then Passed or Failed.",
      },
      {
        q: "Does it need a separate account for my Claude usage?",
        a: "No. Claude usage is checked with Anthropic using the Claude Code login you already have.",
      },
    ],
  },
  {
    slug: "music",
    name: "Music and lyrics",
    blurb: "The song that's playing, with controls and synced lyrics, plus AirPods battery and a slim volume bar.",
    title: "Synced lyrics and Now Playing on your notch",
    description:
      "The song playing in Spotify, Apple Music or YouTube, with controls and lyrics that scroll along, plus AirPods battery and a slim volume bar on the notch.",
    h1: "The song that's playing, with lyrics, on your notch",
    lede: "The song playing in Spotify, Apple Music, YouTube or any player sits on your notch, with controls and lyrics that scroll along. Your AirPods battery, downloads and a slim volume bar show up there too.",
    shots: [shot("day-nowplaying")],
    focus: true,
    moments: {
      heading: "Everyday moments on the closed notch",
      items: [moment("day-songpop"), moment("day-airpods"), moment("day-download"), moment("day-pet")],
    },
    sections: [
      {
        heading: "Now Playing on your MacBook notch",
        blocks: [
          {
            title: "Any player",
            body: "Spotify, Apple Music, YouTube or any player, with controls, Up Next for Apple Music and the player's volume.",
          },
          { title: "Synced lyrics", body: "Lyrics scroll along with the song. They come from LRCLIB, and each song is looked up once." },
          { title: "Music island", body: "While music plays, the closed notch glows in the album's colour." },
          { title: "Beside the song", body: "Your calendar, notes or a camera mirror sit next to it." },
        ],
      },
      {
        heading: "Small things, one glance away",
        blocks: [
          { title: "AirPods battery", body: "AirPods and Bluetooth battery levels show up the moment they connect." },
          { title: "A slim volume bar", body: "A slim volume and brightness bar under the notch instead of the big system pop-up." },
          { title: "Downloads", body: "Progress while a file downloads, then the file, ready to open." },
          { title: "The panda", body: "It lives under the notch and dances to your music." },
        ],
      },
      {
        heading: "Turn on only what you use",
        blocks: [
          { title: "Thirteen tabs, up to seven pinned", body: "Turn on the tabs you use and pin up to seven to the dock. The rest are one click away." },
          { title: "Every alert can be switched off", body: "Settings, Alerts: one switch each." },
          { title: "No notch, Windows or Linux", body: "A small floating oval at the top of the screen does the same job." },
        ],
      },
    ],
    setup: {
      heading: "If the song doesn't show",
      steps: ["Allow NotchAll under Privacy and Security, Automation for your player, then restart NotchAll."],
    },
    needs: [
      "macOS 13 Ventura or later on Apple Silicon, Windows 10 or later, or Linux.",
      "Automation permission for your player, for Now Playing.",
      "Accessibility permission, for the volume and brightness bar.",
    ],
    plan: planRows("All tabs except Servers and Stocks"),
    privacy: "To find lyrics, only the song's title, artist, album and length are sent to LRCLIB.",
    faqs: [
      { q: "Which music apps work?", a: "Spotify, Apple Music, YouTube or any player." },
      { q: "Where do the lyrics come from?", a: "From LRCLIB. They scroll along with the song, and each song is looked up once." },
      {
        q: "The notch doesn't show the song. What do I do?",
        a: "Allow NotchAll under Privacy and Security, Automation for your player, then restart NotchAll.",
      },
      {
        q: "Does it replace the volume pop-up?",
        a: "Yes. A slim volume and brightness bar appears under the notch instead of the big system pop-up. It needs Accessibility permission.",
      },
      { q: "Is Now Playing free?", a: "Yes. Every tab except Servers and Stocks is part of Free." },
      { q: homeFaqs[0].q, a: homeFaqs[0].a },
    ],
  },
];

export function featurePage(slug: string): FeaturePage | undefined {
  return featurePages.find((p) => p.slug === slug);
}

export const featurePath = (slug: string) => `/features/${slug}`;

/** The home page's feature sections (shots.ts ids) and the page that goes deeper on each. */
export const pageForSection: Record<string, { slug: string; label: string }> = {
  share: { slug: "share", label: "More about iPhone sharing" },
  interview: { slug: "interview-coach", label: "More about the interview coach" },
  meetings: { slug: "meetings", label: "More about meetings" },
  developers: { slug: "developer-tools", label: "More about developer tools" },
  everyday: { slug: "music", label: "More about music and lyrics" },
};

/** The download page. */
export const downloadPage = {
  title: "Download for Mac, Windows and Linux",
  description:
    "Get NotchAll for macOS 13 or later on Apple Silicon, Windows 10 or later, or Linux. Every install starts with 14 days of Pro, then continues on Free.",
  h1: "Download NotchAll",
  lede: "For macOS 13 or later on Apple Silicon, Windows 10 or later, and Linux. Every install starts with 14 days of Pro, then continues on Free.",
  requirements: [
    { title: "Mac", body: "macOS 13 Ventura or later on Apple Silicon. Notes transcription needs macOS 26." },
    { title: "Windows", body: "Windows 10 or later." },
    { title: "Linux", body: "X11 recommended." },
  ],
  noNotch:
    "On screens without a notch, and on Windows and Linux, NotchAll shows a small floating oval at the top of the screen instead. iPhone sharing, AirDrop and Grab Text are Mac only.",
  install: [
    "Download the .dmg and drag NotchAll to Applications.",
    "Open it. It lives in the menu bar, not the Dock.",
    "A short setup assistant asks what you use the Mac for and turns on the matching tabs.",
  ],
  permissions: [
    { name: "Automation", for: "Now Playing, live activities, Site Stack" },
    { name: "Accessibility", for: "The volume and brightness bar" },
    { name: "Screen Recording", for: "Grab Text, the Glass blur, screen-share effects" },
    { name: "Microphone", for: "Notes, the Prompter's voice mode" },
    { name: "Bluetooth", for: "Receiving from your iPhone by touch" },
    { name: "Full Disk Access (optional)", for: "Photos copied on your iPhone, Focus, iPhone notifications" },
  ],
  faqs: homeFaqs.filter((f) =>
    [
      "My screen has no notch. Does it still work?",
      "Which Macs are supported?",
      "What happens when the 14-day trial ends?",
      "Do I need an account?",
      "How do updates work?",
    ].includes(f.q),
  ),
};
