"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Gauge,
  Leaf,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  ProjectValidationReport,
  ProjectValidationVerdict,
} from "@/lib/project-validation-types";

interface ProjectAIValidationProps {
  projectId: string;
  initial?: ProjectValidationReport | null;
  /** Signed-in users can ask for a fresh live-model pass. */
  canRegenerate?: boolean;
}

const VERDICT_META: Record<
  ProjectValidationVerdict,
  { label: string; className: string; ring: string; glow: string }
> = {
  strong: {
    label: "Strong candidate",
    className: "border-emerald-300/40 bg-emerald-400/15 text-emerald-100",
    ring: "#34d399",
    glow: "from-emerald-400/25",
  },
  viable: {
    label: "Viable with conditions",
    className: "border-teal-300/40 bg-teal-400/15 text-teal-100",
    ring: "#2dd4bf",
    glow: "from-teal-400/25",
  },
  conditional: {
    label: "Conditional",
    className: "border-amber-300/40 bg-amber-400/15 text-amber-100",
    ring: "#fbbf24",
    glow: "from-amber-400/25",
  },
  high_risk: {
    label: "High risk",
    className: "border-rose-300/40 bg-rose-400/15 text-rose-100",
    ring: "#fb7185",
    glow: "from-rose-400/25",
  },
};

const SEVERITY_META = {
  high: { label: "High", className: "bg-rose-100 text-rose-700 border-rose-200" },
  medium: { label: "Medium", className: "bg-amber-100 text-amber-800 border-amber-200" },
  low: { label: "Low", className: "bg-stone-100 text-stone-600 border-stone-200" },
};

const CHECK_META = {
  pass: {
    icon: CheckCircle2,
    className: "text-emerald-600",
    bg: "bg-emerald-50 border-emerald-200",
  },
  watch: {
    icon: AlertTriangle,
    className: "text-amber-600",
    bg: "bg-amber-50 border-amber-200",
  },
  fail: {
    icon: AlertTriangle,
    className: "text-rose-600",
    bg: "bg-rose-50 border-rose-200",
  },
};

function scoreColor(score: number) {
  if (score >= 8.6) return "#10b981";
  if (score >= 7.4) return "#14b8a6";
  if (score >= 6.3) return "#f59e0b";
  return "#f43f5e";
}

function formatDate(value: string | Date) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ScoreRing({ score }: { score: number }) {
  const color = scoreColor(score);
  const degrees = Math.max(0, Math.min(10, score)) * 36;
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="relative h-28 w-28 shrink-0 rounded-full p-[7px] shadow-[0_0_40px_-8px_rgba(52,211,153,0.55)]"
        style={{
          background: `conic-gradient(${color} ${degrees}deg, rgba(255,255,255,0.13) 0deg)`,
        }}
      >
        <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-[#052e2b]">
          <span className="text-4xl font-bold leading-none tracking-tight text-white">
            {score.toFixed(1)}
          </span>
          <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-emerald-200/70">
            out of 10
          </span>
        </div>
      </div>
      <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-emerald-200/60">
        AI review score
      </span>
    </div>
  );
}

export function ProjectAIValidation({
  projectId,
  initial,
  canRegenerate = false,
}: ProjectAIValidationProps) {
  const [report, setReport] = useState<ProjectValidationReport | null>(initial || null);
  const [loading, setLoading] = useState(!initial);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${projectId}/ai-validation`);
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not load the validation report.");
      }
      setReport(data.validation);
    } catch (err: any) {
      setError(err.message || "Could not load the validation report.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (!initial) load();
  }, [initial, load]);

  const regenerate = async () => {
    setRegenerating(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${projectId}/ai-validation`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not regenerate the report.");
      }
      setReport(data.validation);
    } catch (err: any) {
      setError(err.message || "Could not regenerate the report.");
    } finally {
      setRegenerating(false);
    }
  };

  if (loading) {
    return (
      <section className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-sm">
        <div className="relative bg-gradient-to-br from-[#052e2b] via-emerald-900 to-teal-800 px-6 py-6">
          <div className="flex items-center gap-3 text-emerald-100">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
              <Sparkles className="h-4 w-4 animate-pulse" />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-300">
                AI Validation & Report
              </p>
              <p className="text-sm font-medium text-emerald-50">
                Reading the project brief…
              </p>
            </div>
          </div>
          <div className="mt-5 space-y-2.5">
            <div className="h-3 w-3/4 animate-pulse rounded-full bg-white/10" />
            <div className="h-3 w-full animate-pulse rounded-full bg-white/10" />
            <div className="h-3 w-2/3 animate-pulse rounded-full bg-white/10" />
          </div>
        </div>
        <div className="grid gap-3 p-6 sm:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="animate-pulse rounded-xl border border-stone-200 p-4">
              <div className="h-3 w-24 rounded bg-stone-200" />
              <div className="mt-3 h-2 w-full rounded bg-stone-100" />
              <div className="mt-2 h-2 w-4/5 rounded bg-stone-100" />
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 border-t border-stone-200 px-6 py-4 text-xs text-stone-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
          Scoring impact, feasibility, budget, timeline and risk…
        </div>
      </section>
    );
  }

  if (!report) {
    return (
      <section className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/50 p-6 text-center">
        <Sparkles className="mx-auto h-8 w-8 text-emerald-600" />
        <h2 className="mt-3 font-serif text-xl font-bold text-emerald-950">
          AI Validation & Report
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">
          {error || "The validation report could not be generated right now."}
        </p>
        <Button onClick={load} className="mt-4 bg-emerald-600 hover:bg-emerald-700">
          Try again
        </Button>
      </section>
    );
  }

  const verdict = VERDICT_META[report.verdict] || VERDICT_META.viable;
  const confidence = Math.round(report.confidence);
  const generated = formatDate(report.generatedAt);

  return (
    <section className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_24px_70px_-42px_rgba(6,78,59,0.6)]">
      {/* ------------------------------------------------ header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#052e2b] via-emerald-900 to-teal-800 px-6 py-6 text-white">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-teal-300/10 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.16) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-100">
                <Sparkles className="h-3 w-3" />
                AI Validation & Report
              </span>
              <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-200">
                Automated reviewer
              </span>
            </div>

            <h2 className="mt-3 max-w-xl font-serif text-2xl font-bold leading-snug text-white">
              {report.headline}
            </h2>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${verdict.className}`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {verdict.label}
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100">
                <span className="font-semibold">{confidence}%</span> confidence
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-emerald-100">
                Reviewed {generated}
              </span>
            </div>
          </div>

          <ScoreRing score={report.score} />
        </div>

        <p className="relative mt-5 max-w-3xl text-sm leading-6 text-emerald-50/85">
          {report.summary}
        </p>

        <div className="relative mt-4 grid gap-2 sm:grid-cols-4">
          {report.checks.map((check) => {
            const meta = CHECK_META[check.status];
            const Icon = meta.icon;
            return (
              <div
                key={check.label}
                className={`rounded-lg border px-3 py-2 ${meta.bg}`}
                title={check.note}
              >
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                  <Icon className={`h-3.5 w-3.5 ${meta.className}`} />
                  {check.label}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-stone-600">
                  {check.note}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ------------------------------------------------ body */}
      <div className="space-y-8 px-6 py-7">
        <div>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-emerald-950">
                <Gauge className="h-4 w-4 text-emerald-600" />
                Reviewer scorecard
              </h3>
              <p className="mt-0.5 text-xs text-stone-500">
                Six weighted dimensions, scored out of 10 from the published brief.
              </p>
            </div>
            <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 sm:inline">
              AI generated
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {report.dimensions.map((dimension) => {
              const color = scoreColor(dimension.score);
              return (
                <div
                  key={dimension.key}
                  className="rounded-xl border border-stone-200 bg-stone-50/50 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-stone-800">
                      {dimension.label}
                    </p>
                    <span className="text-sm font-bold" style={{ color }}>
                      {dimension.score.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(4, dimension.score * 10)}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                  <p className="mt-2 text-xs leading-5 text-stone-600">{dimension.note}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              What holds up
            </h3>
            <ul className="mt-3 space-y-3">
              {report.strengths.map((item, index) => (
                <li key={index} className="flex gap-2.5 text-xs leading-5 text-stone-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-amber-950">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Risks to watch
            </h3>
            <ul className="mt-3 space-y-3">
              {report.risks.map((risk, index) => {
                const severity = SEVERITY_META[risk.severity] || SEVERITY_META.medium;
                return (
                  <li key={index} className="text-xs leading-5 text-stone-700">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-stone-900">{risk.title}</span>
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${severity.className}`}
                      >
                        {severity.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-stone-600">{risk.detail}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div>
          <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-emerald-950">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Recommendations before approval
          </h3>
          <div className="mt-3 grid gap-2.5">
            {report.recommendations.map((item, index) => (
              <div
                key={index}
                className="flex gap-3 rounded-lg border border-stone-200 bg-white px-3.5 py-3 text-xs leading-5 text-stone-700"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                  {index + 1}
                </span>
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <div>
            <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-emerald-950">
              <Target className="h-4 w-4 text-emerald-600" />
              Impact snapshot
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {report.impact.map((item, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-emerald-100 bg-gradient-to-br from-emerald-50/80 to-white px-3 py-2.5"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-emerald-950">
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-2 font-serif text-lg font-bold text-emerald-950">
              <Leaf className="h-4 w-4 text-emerald-600" />
              SDG alignment
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {report.sdgs.map((sdg) => (
                <span
                  key={sdg.code}
                  className="inline-flex flex-col rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5"
                  title={sdg.label}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                    {sdg.code}
                  </span>
                  <span className="text-[10px] text-stone-600">{sdg.label}</span>
                </span>
              ))}
            </div>

            <div className="mt-4 space-y-2 text-[11px] text-stone-500">
              <p className="flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-emerald-600" />
                {report.checks.find((check) => check.label === "Delivery capacity")?.note ||
                  "Delivery capacity assessed from role and slot structure."}
              </p>
              <p className="flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                {report.dimensions.find((dimension) => dimension.key === "budget")?.note ||
                  "Budget context assessed from the public brief."}
              </p>
              <p className="flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-emerald-600" />
                {report.dimensions.find((dimension) => dimension.key === "timeline")?.note ||
                  "Timeline assessed from published dates."}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------ footer */}
      <div className="flex flex-col gap-3 border-t border-stone-200 bg-stone-50/70 px-6 py-4 text-[11px] leading-5 text-stone-500 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-2xl">
          <span className="font-semibold text-stone-700">Methodology.</span>{" "}
          {report.methodology}
        </p>
        <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <span className="rounded-full border border-stone-200 bg-white px-2 py-0.5 font-mono text-[10px] text-stone-500">
            {report.model} · v{report.version}
          </span>
          <span>Generated {generated}</span>
          {canRegenerate && (
            <button
              type="button"
              onClick={regenerate}
              disabled={regenerating}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline disabled:opacity-50"
            >
              {regenerating ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              {regenerating ? "Regenerating…" : "Regenerate report"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="border-t border-rose-100 bg-rose-50 px-6 py-2 text-[11px] text-rose-700">
          {error}
        </p>
      )}
    </section>
  );
}
