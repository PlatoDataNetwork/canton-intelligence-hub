import { useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { Github, Mail, Globe, AtSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { safeImage } from "./links";
import { channels, loadTeam, logTouch, STAGE_LABEL, type Contact, type Stage } from "./api";

export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    supabase.auth.getSession().then(({ data }) => {
      if (live) setSession(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return session;
}

/**
 * Runs one write, shows its error instead of failing silently, and refreshes every CRM query
 * once it lands. Accepts a Supabase builder (resolves to { error }) or any promise that throws.
 */
export function useAct() {
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const act = async (fn: () => PromiseLike<unknown>) => {
    setErr(null);
    try {
      const r = (await fn()) as { error?: { message: string } | null } | undefined;
      if (r && typeof r === "object" && r.error) throw new Error(r.error.message);
      await qc.invalidateQueries({ queryKey: ["crm"] });
      return true;
    } catch (x) {
      setErr(x instanceof Error ? x.message : "That change didn't save. Try again.");
      return false;
    }
  };
  return { act, err, clearErr: () => setErr(null) };
}

export function ErrLine({ err }: { err: string | null }) {
  if (!err) return null;
  return (
    <p className="crm-err" role="alert">
      {err}
    </p>
  );
}

export const useTeam = () =>
  useQuery({ queryKey: ["crm", "team"], queryFn: loadTeam, staleTime: 5 * 60_000 });

export function Avatar({
  src,
  name,
  size = 32,
}: {
  src?: string | null;
  name: string;
  size?: number;
}) {
  const [broken, setBroken] = useState(false);
  const image = safeImage(src);
  if (!image || broken)
    return (
      <span
        className="crm-avatar crm-avatar-fallback"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {name.slice(0, 1).toUpperCase()}
      </span>
    );
  return (
    <img
      className="crm-avatar"
      src={`${image}${image.includes("?") ? "&" : "?"}s=${size * 2}`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
    />
  );
}

export function StageBadge({ stage }: { stage: string }) {
  return (
    <span className={`crm-stage crm-stage-${stage}`}>
      <i aria-hidden="true" />
      {STAGE_LABEL[stage as Stage] ?? stage}
    </span>
  );
}

export const fmtDate = (d?: string | null) =>
  d
    ? new Date(d.length === 10 ? d + "T00:00:00Z" : d).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
export const fmtNum = (n: number) => n.toLocaleString("en-US");

/** Channel links that open the right place and log the touch. */
export function ReachButtons({
  contact,
  compact = false,
  onLogged,
}: {
  contact: Pick<
    Contact,
    "id" | "stage" | "profile_url" | "twitter_username" | "public_email" | "blog" | "github_login"
  >;
  compact?: boolean;
  onLogged?: () => void;
}) {
  const qc = useQueryClient();
  const ch = channels(contact);
  const log = (kind: "github" | "x_dm" | "email" | "message", summary: string) => () => {
    void logTouch(contact, kind, summary).then(() => {
      void qc.invalidateQueries({ queryKey: ["crm"] });
      onLogged?.();
    });
  };
  const items: {
    key: string;
    href: string | null;
    label: string;
    icon: ReactNode;
    onClick: () => void;
    title: string;
  }[] = [
    {
      key: "gh",
      href: ch.github,
      label: "GitHub",
      icon: <Github size={15} />,
      onClick: log("github", "Opened GitHub profile"),
      title: `Open @${contact.github_login} on GitHub and log the touch`,
    },
    {
      key: "x",
      href: ch.x,
      label: "Message on X",
      icon: <AtSign size={15} />,
      onClick: log("x_dm", "Opened X profile to message"),
      title: contact.twitter_username
        ? `Open @${contact.twitter_username} on X (use Message there) and log the touch`
        : "No public X account",
    },
    {
      key: "mail",
      href: ch.email,
      label: "Email",
      icon: <Mail size={15} />,
      onClick: log("email", `Email to ${contact.public_email}`),
      title: contact.public_email
        ? `Write to ${contact.public_email} and log the touch`
        : "No public email on the GitHub profile",
    },
    {
      key: "site",
      href: ch.site,
      label: "Website",
      icon: <Globe size={15} />,
      onClick: () => {},
      title: ch.site ? `Open ${ch.site}` : "No website",
    },
  ];
  return (
    <div className={`crm-reach${compact ? " is-compact" : ""}`}>
      {items.map((i) =>
        i.href ? (
          <a
            key={i.key}
            className="crm-btn crm-btn-quiet"
            href={i.href}
            target={i.key === "mail" ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={i.onClick}
            title={i.title}
            aria-label={compact ? i.title : undefined}
          >
            {i.icon}
            {!compact && <span>{i.label}</span>}
          </a>
        ) : (
          <span
            key={i.key}
            className="crm-btn crm-btn-quiet is-off"
            title={i.title}
            aria-label={compact ? i.title : undefined}
            aria-disabled="true"
          >
            {i.icon}
            {!compact && <span>{i.label}</span>}
          </span>
        ),
      )}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="crm-empty">
      <b>{title}</b>
      {children && <p>{children}</p>}
    </div>
  );
}
