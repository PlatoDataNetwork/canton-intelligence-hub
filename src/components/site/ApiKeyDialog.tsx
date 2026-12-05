import { useState, type FormEvent } from "react";
import { Copy, KeyRound, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isValidKey, saveKey } from "./api-key-store";

export function ApiKeyDialog({ open, onOpenChange, version }: { open: boolean; onOpenChange: (open: boolean) => void; version: "v1" | "v2" }) {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [draft, setDraft] = useState("");
  const [created, setCreated] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (mode === "existing") {
      if (!isValidKey(draft)) { setError("Enter a valid Canton Signals API key (csk_…)."); return; }
      saveKey(draft.trim());
      setDraft("");
      onOpenChange(false);
      return;
    }
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const response = await fetch(`/api/public/${version}/keys`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), label: form.get("label") || undefined, website: form.get("website") || "" }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.api_key !== "string" || !isValidKey(data.api_key)) {
        setError(data?.error?.message ?? "Could not create a key. Please try again.");
      } else {
        saveKey(data.api_key);
        setCreated(data.api_key);
      }
    } catch { setError("Network error — please try again."); }
    finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={(next) => { if (!busy) { onOpenChange(next); if (!next) { setCreated(""); setDraft(""); setError(""); setCopied(false); } } }}>
    <DialogContent className="site api-docs-content api-key-dialog" data-no-count>
      <DialogHeader>
        <DialogTitle>{created ? "Your API key is ready" : "Try the API"}</DialogTitle>
        <DialogDescription>{created ? "Saved in this browser. Copy it somewhere safe before continuing." : "Use your existing key or generate a free one to try this request."}</DialogDescription>
      </DialogHeader>
      {created ? <>
        <code className="api-created-key">{created}</code>
        <div className="api-key-actions">
          <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(created); setCopied(true); } catch { setError("Could not copy. Select the key and copy it manually."); } }}><Copy size={16} />{copied ? "Copied" : "Copy key"}</Button>
          <Button className="api-key-primary" onClick={() => { setCreated(""); onOpenChange(false); }}>Continue to request</Button>
        </div>
      </> : <>
        <div className="api-key-modes" role="group" aria-label="API key option">
          <Button variant="outline" aria-pressed={mode === "existing"} onClick={() => { setMode("existing"); setError(""); }}><KeyRound size={16} />Use existing key</Button>
          <Button variant="outline" aria-pressed={mode === "new"} onClick={() => { setMode("new"); setError(""); }}><Plus size={16} />Generate new key</Button>
        </div>
        <form className="api-key-fields" onSubmit={submit}>
          {mode === "existing" ? <label>API key<input type="password" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="csk_…" required maxLength={68} /></label> : <>
            <label>Email<input name="email" type="email" required maxLength={254} placeholder="you@company.com" /></label>
            <label>Project name (optional)<input name="label" maxLength={80} /></label>
            <input name="website" className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          </>}
          <Button type="submit" className="api-key-primary" disabled={busy}>{busy ? "Creating…" : mode === "existing" ? "Save key & continue" : "Generate API key"}</Button>
        </form>
      </>}
      {error && <p className="pg-note" role="alert">{error}</p>}
    </DialogContent>
  </Dialog>;
}