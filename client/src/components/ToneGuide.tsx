import { useEffect } from "react";
import { TONES } from "../../../shared/tones";
import { TonePill } from "./Tone";

export default function ToneGuide({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-[#161925]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="guide-title" className="text-xl font-bold">What the tags mean</h2>
        <p className="mt-1 text-sm text-slate-500">
          A tag says how <i>you</i> intend a message. It's optional, and it never changes your words.
        </p>
        <ul className="mt-4 space-y-3">
          {TONES.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <TonePill tone={t.id} />
              <span className="text-sm">{t.meaning}</span>
              <code className="ml-auto text-xs text-slate-500">{t.indicator}</code>
            </li>
          ))}
        </ul>
        <div className="mt-5 space-y-2 text-sm text-slate-600 dark:text-slate-400">
          <p><b>Ask tone:</b> tap it under an untagged message to ask the sender how they meant it.</p>
          <p><b>Intent, not instruction:</b> a tag says how you mean something, not how the other person must feel. Tagging something hurtful as "Joking" doesn't make it OK.</p>
          <p><b>Curt nudge:</b> very short replies like "Fine." get a gentle prompt to add a tag. You can always send anyway.</p>
        </div>
        <button onClick={onClose} className="mt-6 min-h-11 w-full rounded-xl bg-band font-semibold text-white dark:bg-brand">
          Got it
        </button>
      </div>
    </div>
  );
}
