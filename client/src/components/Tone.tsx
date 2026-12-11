import { TONE_BY_ID, TONES, type ToneId } from "../../../shared/tones";

export function ToneIcon({ tone, className = "size-3.5" }: { tone: ToneId; className?: string }) {
  const t = TONE_BY_ID[tone];
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`flex-none ${className}`}
      style={{ color: t.color }}
      dangerouslySetInnerHTML={{ __html: t.icon }}
    />
  );
}

/** Label + icon + colour. Used wherever a tone is displayed. */
export function TonePill({ tone, note, suffix }: { tone: ToneId; note?: string | null; suffix?: string }) {
  const t = TONE_BY_ID[tone];
  return (
    <span
      className="tone-pill inline-flex max-w-full items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-1.5 text-[13px] font-semibold text-slate-800 dark:text-slate-100"
      style={{ ["--tone" as string]: t.color }}
      title={t.meaning}
    >
      <ToneIcon tone={tone} />
      <span className="truncate">
        {t.label}
        {note ? <span className="font-normal"> · {note}</span> : null}
        {suffix ? <span className="font-normal opacity-75"> · {suffix}</span> : null}
      </span>
    </span>
  );
}

export function TonePicker({
  value,
  onChange,
  wrap = true,
  label = "Intent tag",
}: {
  value: ToneId | null;
  onChange: (t: ToneId | null) => void;
  wrap?: boolean;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex gap-1.5 ${wrap ? "flex-wrap" : "scrollbar-none overflow-x-auto"}`}>
      {TONES.map((t) => (
        <button
          key={t.id}
          type="button"
          title={t.meaning}
          aria-pressed={value === t.id}
          onClick={() => onChange(value === t.id ? null : t.id)}
          className="tone-chip inline-flex min-h-9 flex-none items-center gap-1.5 rounded-full border border-slate-300 bg-white py-0 pr-3 pl-2 text-sm font-medium whitespace-nowrap aria-pressed:font-semibold dark:border-slate-700 dark:bg-[#161925]"
          style={{ ["--tone" as string]: t.color }}
        >
          <ToneIcon tone={t.id} />
          {t.label}
        </button>
      ))}
    </div>
  );
}
