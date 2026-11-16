// @ts-nocheck — imported SIP code, kept close to the source project.
// AI-generated research prompt cards for a single ticker.
// Premium-bento layout: one hero prompt + two medium tiles + three compact tiles.
// Sky-blue accent (`primary`) sits against a deep-navy surface, matching the
// SIP Oracle wordmark direction.
import { useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Loader2, MessageSquare, MousePointerClick, RefreshCw } from "lucide-react";
import { supabase } from "@/sip/sb";
import { cn } from "@/sip/lib/utils";

interface SymbolQuestion {
  title: string;
  category: string;
}

interface SymbolQuestionsProps {
  ticker: string;
  exchange?: string | null;
  name?: string | null;
  logoSlug?: string;
  onPick: (question: string) => void;
  /** Rendered between the description and the prompt grid (e.g. ticker chips). */
  belowIntro?: ReactNode;
}

// Category → accent color. Stays subtle on the small tiles so the hero owns the page.
function categoryTone(category: string): string {
  const c = category.toLowerCase();
  if (c.includes("risk")) return "text-rose-400/90";
  if (c.includes("valuat")) return "text-emerald-400/90";
  if (c.includes("catalyst")) return "text-amber-400/90";
  if (c.includes("macro")) return "text-violet-400/90";
  if (c.includes("compar")) return "text-cyan-400/90";
  return "text-primary/90";
}

const SymbolQuestions = ({ ticker, exchange, name, onPick, belowIntro }: SymbolQuestionsProps) => {
  const [questions, setQuestions] = useState<SymbolQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("symbol-questions", {
        body: { ticker, exchange: exchange ?? undefined, name: name ?? undefined },
      });
      if (invokeError) throw invokeError;
      setQuestions((data?.questions ?? []) as SymbolQuestion[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load prompts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticker]);

  const tiles = questions.slice(0, 9);

  return (
    <div className="flex flex-col items-center text-center w-full">
      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] max-w-3xl">
        <span className="text-primary">Institutional-Grade Research.</span>
        <br />
        <span className="text-foreground">On Demand. Always On.</span>
      </h1>

      <p className="mt-4 text-foreground/60 text-base sm:text-lg max-w-2xl leading-relaxed">
        Real-time, source-cited intelligence on the entire Strategy Stack.
        <br />
        Select a ticker, launch a prompt, or ask your own question below.
      </p>

      {/* How to use — three quick steps */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-3xl text-left">
        {[
          { icon: MousePointerClick, label: "1. Choose a ticker", body: "Pick a symbol from the rail to load tailored research prompts." },
          { icon: ArrowRight, label: "2. Tap a prompt", body: "Click any of the 9 cards below to stream a cite-backed report." },
          { icon: BookOpen, label: "3. Read with citations", body: "Every answer streams with linked sources you can verify in one click." },
        ].map(({ icon: Icon, label, body }) => (
          <div
            key={label}
            className="rounded-xl border border-border bg-card/30 p-3 flex gap-3 items-start"
          >
            <div className="rounded-lg bg-primary/10 text-primary p-2 shrink-0">
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">{label}</p>
              <p className="text-[11px] text-foreground/55 leading-snug mt-0.5">{body}</p>
            </div>
          </div>
        ))}
      </div>



      {belowIntro ? <div className="mt-6 w-full">{belowIntro}</div> : null}

      {/* 3 x 3 prompt grid */}
      <div className="mt-8 w-full">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="h-36 rounded-2xl border border-border bg-card/40 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium underline"
            >
              <RefreshCw className="h-3 w-3" /> Try again
            </button>
          </div>
        ) : tiles.length === 0 ? (
          <div className="rounded-xl border border-border bg-card/40 p-6 text-sm text-foreground/60">
            No prompts available right now. Try regenerating.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tiles.map((q, i) => (
              <motion.button
                key={`q-${i}-${q.title}`}
                type="button"
                onClick={() => onPick(q.title)}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.03 * i }}
                className={cn(
                  "group relative text-left p-5 rounded-2xl border border-border bg-card/40",
                  "transition-all hover:border-primary/50 hover:bg-card/60",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
                  "flex flex-col justify-between min-h-[150px]",
                )}
              >
                <div className="relative">
                  <div className="flex gap-1.5 mb-3">
                    <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[9px] font-bold uppercase tracking-wider border border-primary/20 notranslate">
                      {ticker}
                    </span>
                    {(() => {
                      const m = q.title.match(/Analyze\s+([A-Z0-9]+)/);
                      const sym = m?.[1];
                      if (!sym || sym.toUpperCase() === ticker.toUpperCase()) return null;
                      return (
                        <span className="px-2 py-0.5 rounded bg-foreground/10 text-foreground text-[9px] font-bold uppercase tracking-wider border border-foreground/20 notranslate">
                          {sym}
                        </span>
                      );
                    })()}
                    <span className={cn("px-2 py-0.5 rounded bg-muted text-[9px] font-bold uppercase tracking-wider", categoryTone(q.category))}>
                      {q.category}
                    </span>
                  </div>
                  <h3 className="text-sm font-medium text-foreground/90 group-hover:text-foreground leading-snug">
                    {q.title}
                  </h3>
                </div>
                <div className="relative mt-4 flex items-center gap-1.5 text-foreground/40 group-hover:text-primary text-xs font-medium transition-colors">
                  <span>Generate report</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>


      {!loading && !error && questions.length > 0 && (
        <button
          type="button"
          onClick={() => void load()}
          className="mt-6 inline-flex items-center gap-1.5 text-xs text-foreground/50 hover:text-primary transition-colors group"
        >
          <RefreshCw className="h-3 w-3 transition-transform duration-500 group-hover:rotate-180" />
          Regenerate prompts
        </button>
      )}

      {loading && (
        <p className="mt-4 inline-flex items-center gap-2 text-xs text-foreground/60">
          <Loader2 className="h-3 w-3 animate-spin" />
          Generating tailored prompts…
        </p>
      )}
    </div>
  );
};

export default SymbolQuestions;
