import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { TONES, TONE_BY_ID, type ToneId } from "../../../shared/tones";
import type { StudyCondition } from "../../../shared/study";
import { ToneIcon } from "./Tone";

interface Item {
  id: string;
  context: string;
  text: string;
  intended: ToneId;
  condition: StudyCondition;
}
interface Answer {
  itemId: string;
  condition: StudyCondition;
  chosen: ToneId;
  confidence: number;
  responseMs: number;
}

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

export default function StudyPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [step, setStep] = useState(-1); // -1 intro, items.length = done
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [chosen, setChosen] = useState<ToneId | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const shownAt = useRef(0);
  const participant = useMemo(() => crypto.randomUUID(), []);

  useEffect(() => {
    api<{ items: Item[] }>("/api/study/session").then((r) => setItems(shuffle(r.items)));
  }, []);

  useEffect(() => {
    shownAt.current = performance.now();
    setChosen(null);
    setConfidence(null);
  }, [step]);

  async function submit(all: Answer[]) {
    setStatus("saving");
    try {
      await api("/api/study/responses", { body: { participant, responses: all } });
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  function next() {
    if (!items || !chosen || !confidence) return;
    const it = items[step];
    const a = [...answers, { itemId: it.id, condition: it.condition, chosen, confidence, responseMs: Math.round(performance.now() - shownAt.current) }];
    setAnswers(a);
    setStep(step + 1);
    if (step + 1 === items.length) submit(a);
  }

  const shell = (children: React.ReactNode) => (
    <div className="min-h-full bg-slate-100 px-4 py-10 dark:bg-[#0b0d14]">
      <div className="mx-auto max-w-xl rounded-3xl bg-white p-6 shadow-sm md:p-8 dark:bg-[#161925]">{children}</div>
    </div>
  );

  if (!items) return shell(<p className="text-slate-500">Loading…</p>);

  if (step === -1)
    return shell(
      <>
        <p className="text-sm font-semibold tracking-widest text-brand uppercase">ToneSync reading study</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">How did they mean it?</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-300">
          You'll read {items.length} short text messages. For each, pick how you think the sender meant it, then say how
          sure you are. Some messages show extra tone information and some don't. It takes about 5 minutes.
        </p>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-400">
          <li>It's anonymous: we store a random ID, your answers and how long each took. No name or email.</li>
          <li>There are no right or wrong people here, only messages that are hard to read.</li>
          <li>You can stop at any time by closing the page; nothing is saved until the end.</li>
        </ul>
        <button onClick={() => setStep(0)} className="mt-6 min-h-12 w-full rounded-xl bg-band font-semibold text-white dark:bg-brand">
          I agree, start
        </button>
      </>,
    );

  if (step >= items.length) {
    const correct = answers.filter((a) => items.find((i) => i.id === a.itemId)?.intended === a.chosen).length;
    return shell(
      <>
        <h1 className="text-3xl font-extrabold tracking-tight">Thank you!</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-300">
          {status === "saving" && "Saving your answers…"}
          {status === "saved" && "Your answers are saved."}
          {status === "error" && (
            <>
              Saving failed.{" "}
              <button className="font-semibold text-brand underline" onClick={() => submit(answers)}>
                Try again
              </button>
            </>
          )}
        </p>
        <p className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-white/5">
          You matched the sender's intent on <b>{correct}</b> of {items.length} messages.
        </p>
        <a href="/" className="mt-6 inline-block font-semibold text-brand underline">
          Try the ToneSync chat
        </a>
      </>,
    );
  }

  const it = items[step];
  const tone = TONE_BY_ID[it.intended];
  const showColor = it.condition === "color" || it.condition === "both";
  const showLabel = it.condition === "label" || it.condition === "both";

  return shell(
    <>
      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>
          Message {step + 1} of {items.length}
        </span>
        <span className="h-1.5 w-32 rounded-full bg-slate-100 dark:bg-white/10">
          <span className="block h-full rounded-full bg-brand" style={{ width: `${(step / items.length) * 100}%` }} />
        </span>
      </div>

      {it.condition === "color" && (
        <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 rounded-xl bg-slate-50 p-3 text-xs dark:bg-white/5" aria-label="Colour key">
          <span className="font-semibold">Colour key:</span>
          {TONES.map((t) => (
            <span key={t.id} className="inline-flex items-center gap-1">
              <span className="size-3 rounded-sm" style={{ background: t.color }} />
              {t.label}
            </span>
          ))}
        </div>
      )}

      <p className="mt-5 text-sm text-slate-500">{it.context}:</p>
      <div className="mt-2 flex flex-col items-start rounded-2xl bg-slate-50 p-5 dark:bg-[#10121b]">
        <div
          className={`rounded-2xl rounded-bl-md bg-white px-4 py-2.5 text-lg shadow-sm dark:bg-[#232736] ${showColor ? "bubble-tagged-them" : ""}`}
          style={showColor ? { ["--tone" as string]: tone.color } : undefined}
        >
          {it.text}
        </div>
        {showLabel && (
          <span
            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-1.5 text-[13px] font-semibold ${showColor ? "tone-pill" : "border border-slate-300 dark:border-slate-600"}`}
            style={showColor ? { ["--tone" as string]: tone.color } : undefined}
          >
            {showColor ? <ToneIcon tone={tone.id} /> : <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" dangerouslySetInnerHTML={{ __html: tone.icon }} />}
            {tone.label}
          </span>
        )}
      </div>

      <fieldset className="mt-6">
        <legend className="font-semibold">How do you think they meant it?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={chosen === t.id}
              onClick={() => setChosen(t.id)}
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-left text-sm font-medium aria-pressed:border-band aria-pressed:bg-band aria-pressed:text-white dark:border-slate-700 dark:aria-pressed:border-brand dark:aria-pressed:bg-brand"
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="font-semibold">How sure are you?</legend>
        <div className="mt-2 flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={confidence === n}
              onClick={() => setConfidence(n)}
              className="min-h-11 flex-1 rounded-xl border border-slate-300 font-semibold aria-pressed:border-band aria-pressed:bg-band aria-pressed:text-white dark:border-slate-700 dark:aria-pressed:border-brand dark:aria-pressed:bg-brand"
            >
              {n}
            </button>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-slate-500">
          <span>Just guessing</span>
          <span>Completely sure</span>
        </div>
      </fieldset>

      <button
        onClick={next}
        disabled={!chosen || !confidence}
        className="mt-6 min-h-12 w-full rounded-xl bg-band font-semibold text-white disabled:opacity-40 dark:bg-brand"
      >
        {step + 1 === items.length ? "Finish" : "Next"}
      </button>
    </>,
  );
}
