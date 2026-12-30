import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useAccount, useSignOut } from "./account";
import "./account.css";

// Plain links: leaving the dashboard for sign-in needs a fresh page load (see src/crm/AGENTS.md).
const SIGN_IN = "/auth";
const initialOf = (email: string) => (email[0] ?? "?").toUpperCase();

/** Header control: "Sign in", or an account button with a small menu. All three states take the same space. */
export function AccountMenu() {
  const account = useAccount();
  const qc = useQueryClient();
  const { signOut, busy, error } = useSignOut();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const signIn = useRef<HTMLAnchorElement>(null);
  const lastId = useRef<string | undefined>(undefined);
  const refocus = useRef(false);
  const id = account?.id;

  // Another tab signed out or changed account: nothing the last person loaded may stay in memory.
  useEffect(() => {
    if (lastId.current && lastId.current !== id) qc.removeQueries({ queryKey: ["crm"] });
    lastId.current = id;
    if (id) return;
    setOpen(false);
    if (refocus.current) signIn.current?.focus();
    refocus.current = false;
  }, [id, qc]);

  useEffect(() => {
    if (!open) return;
    // Fixed, because the dashboard clips anything that hangs out of the header.
    const place = () => {
      const r = button.current?.getBoundingClientRect();
      if (r) setPos({ top: Math.round(r.bottom + 8), right: Math.max(8, Math.round(document.documentElement.clientWidth - r.right)) });
    };
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    place();
    items()[0]?.focus();
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  const items = () => [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) {
      if (e.key !== "ArrowDown") return;
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (e.key === "Tab") return setOpen(false);
    if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
      button.current?.focus();
      return;
    }
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all.at(to % all.length)?.focus();
  };

  if (account === undefined) return <div className="acct"><span className="acct-btn acct-wait" aria-hidden="true" /></div>;
  if (!account) return <div className="acct"><a ref={signIn} className="acct-btn acct-signin" href={SIGN_IN}>Sign in</a></div>;
  return (
    <div className="acct" ref={root} onKeyDown={onKeyDown}>
      <button ref={button} type="button" className="acct-btn" aria-label="Your account" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="acct-initial notranslate" translate="no" aria-hidden="true">{initialOf(account.email)}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div className="acct-pop" style={pos}>
          <p className="acct-email notranslate" translate="no">{account.email}</p>
          <div role="menu" aria-label="Your account">
            <a role="menuitem" tabIndex={-1} href="/crm">Open CRM</a>
            <button
              role="menuitem"
              tabIndex={-1}
              type="button"
              aria-disabled={busy}
              onClick={() => {
                if (busy) return;
                refocus.current = true;
                void signOut().then((done) => { if (!done) refocus.current = false; });
              }}
            >
              {busy ? "Signing out…" : "Sign out"}
            </button>
          </div>
          {error && <p className="acct-err" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}

/** Account row for the dashboard sidebar and the top of both phone menus. */
export function AccountBox({ drawer = false }: { drawer?: boolean }) {
  const account = useAccount();
  const { signOut, busy, error } = useSignOut();
  return (
    <div className={`ci-acct${drawer ? " acct-drawer" : ""}`} data-state={account === undefined ? "wait" : account ? "in" : "out"}>
      <i className="notranslate" translate="no" aria-hidden="true">{account === undefined ? "" : account ? initialOf(account.email) : "G"}</i>
      <div>
        {account ? (
          <>
            <b className="notranslate" translate="no" title={account.email}>{account.email}</b>
            {drawer && <a className="ci-acct-act" href="/crm">Open CRM</a>}
            <button type="button" className="ci-acct-act" disabled={busy} onClick={() => void signOut()}>{busy ? "Signing out…" : "Sign out"}</button>
          </>
        ) : (
          <><b>Guest</b><span>Free Forever</span></>
        )}
      </div>
      {!account && <a className="ci-acct-act" href={SIGN_IN}>Sign in</a>}
      {error && <p className="acct-err" role="alert">{error}</p>}
    </div>
  );
}
