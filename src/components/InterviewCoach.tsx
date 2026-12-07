import { Bot, KeyRound, Mic, Sparkles } from "lucide-react";
import { CropFrame, CropMedia, type FrameWidth } from "@/components/media/Screen";
import { cropFor } from "@/lib/focus";

// The middle of /features/interview-coach. The sample interview (Alex, a designer applying to Lumen Health) is the one
// the app's captures use (tools/capture/data-interview.mjs), so these drawings match the real screens below them.

const ROLE = "Senior Product Designer at Lumen Health";
const QUESTION = "Tell me about a time you had to push back on a stakeholder about a design decision.";
const ANSWER =
  "At Harbor, our head of sales wanted a pop-up asking every new patient for a referral code before they could book.";
const SCRIPT = [
  "Hi, I'm Alex. I'm a product designer, and for the last six years I've been making healthcare apps feel less like paperwork.",
  "[Smile, slow down]",
  "At Harbor I led the redesign of our telehealth booking flow. We watched twenty patients try to book a visit, and most of them gave up at the insurance step.",
  "So we rebuilt it around one question per screen. Completed bookings went up thirty-two percent in the first month.",
  "[Pause]",
  "I also built the design system that four teams use today.",
];

/** Three cards a row from lg, in the 1120 column. */
const MODE_FRAME: FrameWidth = [
  { min: 1120, w: "352px" },
  { min: 1024, w: "calc((100vw - 64px) / 3)" },
  { w: "calc(100vw - 32px)" },
];

const modes = [
  {
    src: "int-prompter-script",
    live: "prompter",
    alt: "The teleprompter scrolling a script right under the camera",
    title: "Teleprompter",
    body: "Your script scrolls under the camera at the pace you set, with the text as big as you need.",
  },
  {
    src: "int-coach-live",
    live: "coach",
    alt: "The live coach showing the interviewer's question and a suggested answer",
    title: "Live coach",
    body: "On the call, it hears the question and writes an answer from your background as the question ends.",
  },
  {
    src: "int-practice",
    live: "practice",
    alt: "Practice mode with an interviewer asking questions",
    title: "Practice",
    body: "An interviewer asks, you answer out loud, and you get feedback before the next question.",
  },
];

/** A MacBook's top edge with its camera, and the Prompter hanging under it, scrolling Alex's script. */
function PrompterDemo() {
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[#0d0c12] px-6 pb-10 sm:px-10" aria-hidden>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(50%_70%_at_50%_0%,rgba(255,79,18,0.22),transparent_75%)]" />
      {/* the notch, with the camera in it */}
      <div className="relative mx-auto flex h-7 w-40 items-center justify-center rounded-b-[14px] bg-black">
        <span className="size-2.5 rounded-full bg-[#1b2440] ring-2 ring-[#0b0f1d]">
          <span className="block size-1 translate-x-[3px] translate-y-[3px] rounded-full bg-[#5b7cff]/70" />
        </span>
      </div>
      {/* your eyes stay here */}
      <div className="relative mx-auto mt-2 flex w-fit items-center gap-2 text-[12px] font-medium text-white/45">
        <span className="h-px w-8 bg-white/20" />
        Eyes on the camera
        <span className="h-px w-8 bg-white/20" />
      </div>
      {/* the Prompter */}
      <div className="relative mx-auto mt-4 max-w-md rounded-[22px] bg-black/80 p-5 ring-1 ring-white/10">
        <div className="flex items-center justify-between text-[12px] text-white/50">
          <span>≡ Teleprompter</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-white/70">Pitch</span>
        </div>
        <div className="mt-3 h-44 overflow-hidden [mask-image:linear-gradient(180deg,transparent,#000_18%,#000_70%,transparent)]">
          <div className="prompter-roll flex flex-col gap-4 text-[19px] leading-snug font-medium text-white">
            {[...SCRIPT, ...SCRIPT].map((line, i) => (
              <p key={i} className={line.startsWith("[") ? "text-[15px] text-signal" : ""}>
                {line}
              </p>
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-[12px] text-white/50">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-ok" /> Scrolling at your pace
          </span>
          <span className="flex items-center gap-3 text-white/70">
            <span>−</span>AA<span>+</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, body, children }: { n: number; title: string; body: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col">
      <div className="flex items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[14px] font-semibold text-white">{n}</span>
        <h3 className="text-[17px] font-semibold">{title}</h3>
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-ink/60">{body}</p>
      <div className="mt-5 flex-1 rounded-[22px] bg-[#0d0c12] p-5 text-white" aria-hidden>
        {children}
      </div>
    </li>
  );
}

export function InterviewCoachSections() {
  const crop = cropFor(modes.map((m) => m.src));
  return (
    <>
      {/* the teleprompter */}
      <section className="bg-card py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1120px] items-center gap-12 px-4 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="text-[15px] font-medium text-signal">Teleprompter</p>
            <h2 className="type-heading mt-3 text-[clamp(1.9rem,3.4vw,2.8rem)]">Read your notes and still look at people</h2>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-ink/60">
              The Prompter scrolls your script right under the camera at the pace you set. On a video call, your eyes stay next to
              the lens, so you read and still look at the people you&apos;re talking to.
            </p>
            <ul className="mt-8 grid max-w-md gap-3 text-[15px] text-ink/70 sm:grid-cols-2">
              {["Right under the camera", "Scrolls at your pace", "Text as big as you need", "Switch between scripts"].map((t) => (
                <li key={t} className="flex items-center gap-2.5">
                  <span className="size-1.5 shrink-0 rounded-full bg-signal" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <PrompterDemo />
        </div>
      </section>

      {/* the live coach, in order */}
      <section className="py-20 sm:py-28">
        <div className="mx-auto max-w-[1120px] px-4">
          <div className="max-w-2xl">
            <p className="text-[15px] font-medium text-signal">Live coach</p>
            <h2 className="type-heading mt-3 text-[clamp(1.9rem,3.4vw,2.8rem)]">How the live coach answers with you</h2>
            <p className="mt-5 text-[17px] leading-relaxed text-ink/60">
              It works only from what you tell it about yourself, so every answer is about your own experience.
            </p>
          </div>
          <ol className="mt-12 grid gap-8 lg:grid-cols-3 lg:gap-6">
            <Step n={1} title="Add your background" body="Your role, the job description and your notes. The coach uses only those facts.">
              <p className="text-[12px] text-white/45">Interviewing for</p>
              <p className="mt-1 text-[15px] font-medium">{ROLE}</p>
              <p className="mt-4 text-[12px] text-white/45">About you</p>
              <p className="mt-1 text-[14px] leading-relaxed text-white/75">
                Six years in product design. Led the redesign of a telehealth booking flow at Harbor.
              </p>
            </Step>
            <Step n={2} title="The interviewer asks" body="During the call, the coach listens to the interviewer's side.">
              <p className="flex items-center gap-2 text-[12px] text-white/55">
                <span className="relative flex size-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-ok/60 motion-reduce:animate-none" />
                  <span className="relative size-2 rounded-full bg-ok" />
                </span>
                Listening to the call
              </p>
              <p className="mt-4 text-[12px] text-white/45">Interviewer</p>
              <p className="mt-1 text-[16px] leading-snug">{QUESTION}</p>
            </Step>
            <Step n={3} title="Your answer appears" body="As the question ends, an answer from your background shows under the camera.">
              <p className="text-[12px] text-white/45">Q · {QUESTION}</p>
              <p className="mt-3 text-[19px] leading-snug font-semibold">{ANSWER}</p>
            </Step>
          </ol>
        </div>
      </section>

      {/* the three modes, as they really look */}
      {crop && (
        <section className="bg-card py-20 sm:py-28">
          <div className="mx-auto max-w-[1120px] px-4">
            <h2 className="type-heading max-w-2xl text-[clamp(1.9rem,3.4vw,2.8rem)]">Three ways to use it</h2>
            <ul className="mt-12 grid gap-x-6 gap-y-10 lg:grid-cols-3">
              {modes.map((m) => (
                <li key={m.src}>
                  <CropFrame crop={crop}>
                    <CropMedia shot={{ src: m.src, alt: m.alt }} crop={crop} frame={MODE_FRAME} live={m.live} />
                  </CropFrame>
                  <h3 className="mt-5 text-[17px] font-semibold">{m.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-ink/60">{m.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* languages and AI */}
      <section className="py-20 sm:py-28">
        <div className="mx-auto grid max-w-[1120px] gap-3 px-4 lg:grid-cols-2">
          <div className="rounded-[28px] bg-card p-7 ring-1 ring-line sm:p-9">
            <Mic className="size-5 text-signal" />
            <h2 className="type-heading mt-4 text-[clamp(1.5rem,2.4vw,2rem)]">English, Filipino and Taglish</h2>
            <ul className="mt-6 flex flex-wrap gap-2">
              {["English", "Filipino", "Taglish", "About 100 more"].map((l, i) => (
                <li
                  key={l}
                  className={`rounded-full px-4 py-2 text-[14px] font-medium ${i < 3 ? "bg-ink text-white" : "bg-paper text-ink/70 ring-1 ring-line"}`}
                >
                  {l}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[15px] leading-relaxed text-ink/60">
              Filipino, Taglish and the other languages use Whisper, a free speech model you download once in Settings,
              Transcription (about 550 MB). It runs on your Mac. Without it, the Mac&apos;s speech engine handles one language at a
              time.
            </p>
          </div>
          <div className="rounded-[28px] bg-card p-7 ring-1 ring-line sm:p-9">
            <Sparkles className="size-5 text-signal" />
            <h2 className="type-heading mt-4 text-[clamp(1.5rem,2.4vw,2rem)]">Your choice of AI</h2>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {[
                { icon: Sparkles, name: "NotchAll AI", body: "Hosted by NotchAll." },
                { icon: Bot, name: "Your Claude Code login", body: "Use the plan you already have." },
                { icon: KeyRound, name: "Your own API key", body: "Bring a key from your AI provider." },
              ].map(({ icon: Icon, name, body }) => (
                <li key={name} className="flex items-center gap-4 py-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-paper ring-1 ring-line">
                    <Icon className="size-4 text-ink/70" />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold">{name}</span>
                    <span className="block text-[14px] text-ink/60">{body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
