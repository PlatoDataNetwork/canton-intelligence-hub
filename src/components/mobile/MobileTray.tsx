import { useLocation, useRouter, useMatches } from "@tanstack/react-router";
import { Home, Radio, Network, BookOpen, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MOBILE_SHORTCUTS, mobileDestination, mobileShortcutActive } from "./mobile-navigation";

const ICONS = { home: Home, signals: Radio, registry: Network, research: BookOpen, agent: Sparkles };
const LABELS = { home: "Home", signals: "Signals", registry: "Project Registry", research: "Research", agent: "Agent" };

export function MobileTray() {
  const { pathname } = useLocation();
  const router = useRouter();
  const dashboard = useMatches().some((match) => match.routeId === "/_dashboard");
  return (
    <nav className="mobile-tray" aria-label="Mobile shortcuts">
      {MOBILE_SHORTCUTS.map((key) => {
        const Icon = ICONS[key];
        const href = mobileDestination(key, dashboard);
        const active = mobileShortcutActive(key, pathname);
        return href ? (
          <Button key={key} asChild variant="ghost" className="mobile-tray-item">
            <a href={href} aria-label={LABELS[key]} title={LABELS[key]} aria-current={active ? "page" : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                window.dispatchEvent(new Event("ci:close-drawer"));
                router.history.push(href);
              }}><Icon aria-hidden="true" /></a>
          </Button>
        ) : (
          <Button key={key} variant="ghost" className="mobile-tray-item" data-ow-agent="" aria-label="Agent" title="Agent"
            aria-haspopup="dialog" aria-expanded={false}><Icon aria-hidden="true" /></Button>
        );
      })}
    </nav>
  );
}