// @ts-nocheck — imported CIP code, kept close to the source project.
// Renders the canonical 4/5/8-card live stat row. Single source of truth for
// /community and the Ask CIP overlay.
import { Card, CardContent } from "@/sip/components/ui/card";
import { TrendingUp, TrendingDown } from "lucide-react";
import { useSipStatCards, type UseSipStatCardsOptions } from "@/sip/hooks/useSipStatCards";
import { cn } from "@/sip/lib/utils";

interface SipStatCardsRowProps extends UseSipStatCardsOptions {
  className?: string;
}

// Per-symbol brand accents — colored border + soft outer glow.
const BRAND_STYLE: Record<string, { border: string; glow: string }> = {
  "cip-index": {
    border: "border-orange-500/60",
    glow: "shadow-[0_0_0_1px_hsl(24_95%_53%/0.35),0_0_24px_-4px_hsl(24_95%_53%/0.45)]",
  },
  "sip-token": {
    border: "border-orange-500/60",
    glow: "shadow-[0_0_0_1px_hsl(24_95%_53%/0.35),0_0_24px_-4px_hsl(24_95%_53%/0.45)]",
  },
  "btc-price": {
    border: "border-sky-500/60",
    glow: "shadow-[0_0_0_1px_hsl(199_89%_48%/0.35),0_0_24px_-4px_hsl(199_89%_48%/0.45)]",
  },
  "mstr-price": {
    border: "border-emerald-500/60",
    glow: "shadow-[0_0_0_1px_hsl(160_84%_39%/0.35),0_0_24px_-4px_hsl(160_84%_39%/0.45)]",
  },
  "strc-price": {
    border: "border-sky-500/60",
    glow: "shadow-[0_0_0_1px_hsl(199_89%_48%/0.35),0_0_24px_-4px_hsl(199_89%_48%/0.45)]",
  },
  "strd-price": {
    border: "border-fuchsia-500/60",
    glow: "shadow-[0_0_0_1px_hsl(292_84%_61%/0.35),0_0_24px_-4px_hsl(292_84%_61%/0.45)]",
  },
  "strk-price": {
    border: "border-pink-500/60",
    glow: "shadow-[0_0_0_1px_hsl(330_81%_60%/0.35),0_0_24px_-4px_hsl(330_81%_60%/0.45)]",
  },
  "strf-price": {
    border: "border-emerald-400/60",
    glow: "shadow-[0_0_0_1px_hsl(152_76%_52%/0.35),0_0_24px_-4px_hsl(152_76%_52%/0.45)]",
  },
};

const SipStatCardsRow = ({ className, ...opts }: SipStatCardsRowProps) => {
  const cards = useSipStatCards(opts);
  const colsClass =
    cards.length >= 8
      ? "grid-cols-2 md:grid-cols-4"
      : cards.length >= 5
        ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
        : "grid-cols-2 lg:grid-cols-4";

  return (
    <div className={cn("grid gap-3", colsClass, className)}>
      {cards.map((c) => {
        const brand = BRAND_STYLE[c.id];
        return (
          <Card
            key={c.id}
            className={cn(
              "bg-card/80",
              brand ? cn("border", brand.border, brand.glow) : "border-border/60",
            )}
          >
            <CardContent className="p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <c.Icon className="h-3 w-3" />
                {c.label}
              </div>
              <div className="mt-1">
                <div className="text-xl font-bold tabular-nums text-foreground notranslate truncate">
                  {c.value}
                </div>
                {c.sub && (
                  <div
                    className={cn(
                      "mt-0.5 flex items-center gap-1 text-[11px] font-medium tabular-nums",
                      c.subUp === true
                        ? "text-emerald-500"
                        : c.subUp === false
                          ? "text-red-500"
                          : "text-muted-foreground",
                    )}
                  >
                    {c.subUp === true && <TrendingUp className="h-3 w-3" />}
                    {c.subUp === false && <TrendingDown className="h-3 w-3" />}
                    <span className="truncate">{c.sub}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default SipStatCardsRow;
