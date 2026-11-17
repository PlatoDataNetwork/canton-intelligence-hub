// @ts-nocheck — imported CIP code, kept close to the source project.
import { Globe, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/sip/components/ui/dropdown-menu";
import { LANGUAGES } from "@/sip/lib/i18n";
import { useLanguage } from "@/sip/hooks/useLanguage";
import { cn } from "@/sip/lib/utils";

const LanguageSwitcher = () => {
  const { code, setLanguage } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="notranslate flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-muted/50 hover:bg-muted text-foreground transition-colors"
        title="Language"
        aria-label="Select language"
      >
        <Globe className="w-4 h-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="notranslate w-56 border border-border bg-popover/95 backdrop-blur-md text-popover-foreground shadow-lg"
      >
        <DropdownMenuLabel className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
          Language
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="max-h-80 overflow-y-auto">
          {LANGUAGES.map((lang) => {
            const active = lang.code === code;
            return (
              <DropdownMenuItem
                key={lang.code}
                onSelect={() => setLanguage(lang.code)}
                className={cn(
                  "flex items-center justify-between gap-3 cursor-pointer rounded-sm px-2 py-2 text-sm",
                  active
                    ? "bg-accent/60 text-accent-foreground"
                    : "hover:bg-accent/40 focus:bg-accent/40",
                )}
              >
                <span className="font-medium">{lang.label}</span>
                {active && <Check className="w-4 h-4 text-primary shrink-0" />}
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default LanguageSwitcher;
