import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { STUDY_CONDITIONS } from "../../../shared/study";

interface Row {
  responses: number;
  accuracy: number | null;
  meanConfidence: number | null;
  meanResponseMs: number | null;
}
const NAMES: Record<string, string> = {
  none: "No tone info",
  color: "Colour only",
  label: "Label only",
  both: "Colour + label (ToneSync)",
};

export default function StudyResults() {
  const key = new URLSearchParams(window.location.search).get("key") ?? "";
  const qs = key ? `key=${encodeURIComponent(key)}` : "";
  const [data, setData] = useState<{ participants: number; byCondition: Record<string, Row> } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<typeof data>(`/api/study/results${qs ? `?${qs}` : ""}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [qs]);

  const pct = (v: number | null) => (v == null ? "–" : `${Math.round(v * 100)}%`);
  const num = (v: number | null, d = 2) => (v == null ? "–" : v.toFixed(d));

  return (
    <div className="min-h-full bg-slate-100 px-4 py-10 dark:bg-[#0b0d14]">
      <div className="mx-auto max-w-3xl rounded-3xl bg-white p-6 shadow-sm md:p-8 dark:bg-[#161925]">
        <h1 className="text-2xl font-extrabold">Reading study results</h1>
        {error && <p className="mt-4 text-red-600">{error}</p>}
        {data && (
          <>
            <p className="mt-1 text-slate-500">{data.participants} participants</p>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-700">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Condition</th>
                    <th className="py-2 pr-4 text-right font-medium">Responses</th>
                    <th className="py-2 pr-4 text-right font-medium">Matched intent</th>
                    <th className="py-2 pr-4 text-right font-medium">Confidence (1–5)</th>
                    <th className="py-2 text-right font-medium">Time per message</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {STUDY_CONDITIONS.map((c) => {
                    const r = data.byCondition[c];
                    return (
                      <tr key={c} className="border-b border-slate-100 dark:border-slate-800">
                        <td className="py-2 pr-4 font-medium">{NAMES[c]}</td>
                        <td className="py-2 pr-4 text-right">{r.responses}</td>
                        <td className="py-2 pr-4 text-right">{pct(r.accuracy)}</td>
                        <td className="py-2 pr-4 text-right">{num(r.meanConfidence)}</td>
                        <td className="py-2 text-right">{r.meanResponseMs == null ? "–" : `${(r.meanResponseMs / 1000).toFixed(1)} s`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <a className="mt-5 inline-block font-semibold text-brand underline" href={`/api/study/results?format=csv${qs ? `&${qs}` : ""}`}>
              Download raw CSV
            </a>
            <p className="mt-4 text-xs text-slate-500">
              Descriptive numbers only. See docs/study-protocol.md for the planned analysis.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
