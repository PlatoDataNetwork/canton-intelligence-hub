import { useEffect, useRef, useState, type ReactNode } from "react";

type Msg = { role: "user" | "assistant"; content: string };
const STORE = "ci:analyst-chat";
const STARTERS = [
  "Give me the 60-second state of the Canton ecosystem",
  "Which registry projects have the most active GitHub?",
  "Compare the tokenization platforms in the registry",
  "Summarise what this page's company actually does",
];

/* Minimal, safe markdown: headings, bullets, bold, inline code, links. */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*)\))|(\*\*([^*]+)\*\*)|(`([^`]+)`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<a key={key + i++} href={m[3]} target="_blank" rel="noopener noreferrer">{m[2]}</a>);
    else if (m[4]) out.push(<strong key={key + i++}>{m[5]}</strong>);
    else out.push(<code key={key + i++}>{m[7]}</code>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={"u" + blocks.length}>{list}</ul>);
    list = [];
  };
  text.split("\n").forEach((line, n) => {
    const t = line.trim();
    if (/^[-*•]\s+/.test(t)) return void list.push(<li key={n}>{inline(t.replace(/^[-*•]\s+/, ""), "l" + n)}</li>);
    flush();
    if (!t) return;
    const h = t.match(/^#{1,4}\s+(.*)/);
    if (h) blocks.push(<h4 key={n}>{inline(h[1]!, "h" + n)}</h4>);
    else if (/^\|.*\|$/.test(t)) {
      if (/^\|[\s:|-]+\|$/.test(t)) return;
      blocks.push(<div key={n} className="ac-row">{t.slice(1, -1).split("|").map((c, j) => <span key={j}>{inline(c.trim(), `t${n}-${j}`)}</span>)}</div>);
    } else blocks.push(<p key={n}>{inline(t, "p" + n)}</p>);
  });
  flush();
  return <>{blocks}</>;
}

export function AnalystChat({ page }: { page: () => string }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bodyRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const hoverTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    try { setMsgs(JSON.parse(sessionStorage.getItem(STORE) || "[]")); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (!busy) sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30)));
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight });
  }, [msgs, busy]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setError("");
    setInput("");
    const next: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs([...next, { role: "assistant", content: "" }]);
    setBusy(true);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const res = await fetch("/api/public/analyst-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-12), page: page() }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error || "The analyst is unavailable right now.");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMsgs([...next, { role: "assistant", content: acc }]);
      }
      if (!acc.trim()) throw new Error("No answer came back — try rephrasing.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setError((e as Error).message);
        setMsgs(next);
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  return (
    <>
      <style>{CSS}</style>
      <button
        type="button"
        className={"ac-fab" + (open ? " is-open" : "")}
        aria-label={open ? "Close Infiniti analyst chat" : "Open Infiniti analyst chat"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => { hoverTimer.current = window.setTimeout(() => setOpen(true), 350); }}
        onMouseLeave={() => window.clearTimeout(hoverTimer.current)}
      >
        <img src="/favicon.svg" alt="" />
        <span className="ac-pulse" />
      </button>
      <div className={"ac-scrim" + (open ? " show" : "")} onClick={() => setOpen(false)} />
      <aside className={"ac-panel" + (open ? " show" : "")} aria-label="Infiniti analyst" aria-hidden={!open} translate="no">
        <header>
          <img src="/favicon.svg" alt="" />
          <div>
            <b>Infiniti</b>
            <small>Canton ecosystem research analyst</small>
          </div>
          {msgs.length > 0 && <button type="button" className="ac-ghost" onClick={() => { abortRef.current?.abort(); setMsgs([]); setError(""); }}>New chat</button>}
          <button type="button" className="ac-x" aria-label="Close chat" onClick={() => setOpen(false)}>×</button>
        </header>
        <div className="ac-body" ref={bodyRef}>
          {msgs.length === 0 && (
            <div className="ac-hello">
              <p>Good day. I've read every registry company's homepage, the canton.network site, the GitHub trail and the Deep Dive — so you don't have to. What shall we dig into?</p>
              {STARTERS.map((s) => <button type="button" key={s} onClick={() => send(s)}>{s}</button>)}
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={"ac-msg " + m.role}>
              {m.role === "assistant" ? (m.content ? <Markdown text={m.content} /> : <span className="ac-dots"><i /><i /><i /></span>) : m.content}
            </div>
          ))}
          {error && <div className="ac-err">{error} <button type="button" onClick={() => { const last = [...msgs].reverse().find((m) => m.role === "user"); if (last) { setMsgs(msgs.slice(0, msgs.lastIndexOf(last))); send(last.content); } }}>Retry</button></div>}
        </div>
        <form className="ac-input" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <textarea
            rows={1}
            value={input}
            placeholder="Ask about any Canton company, repo or trend…"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
          />
          {busy ? <button type="button" onClick={() => abortRef.current?.abort()}>Stop</button> : <button type="submit" disabled={!input.trim()}>Send</button>}
        </form>
        <footer>Informational only · AI can be wrong · not financial advice</footer>
      </aside>
    </>
  );
}

const CSS = `
.ac-fab{position:fixed;right:22px;bottom:22px;z-index:60;width:60px;height:60px;border-radius:50%;border:1px solid rgba(230,255,106,.5);background:#111214;cursor:pointer;display:grid;place-items:center;box-shadow:0 0 0 0 rgba(230,255,106,.5),0 10px 30px rgba(0,0,0,.45);transition:transform .25s,box-shadow .25s,opacity .25s}
.ac-fab:hover{transform:translateY(-2px) scale(1.05);box-shadow:0 0 28px rgba(230,255,106,.45),0 10px 30px rgba(0,0,0,.45)}
.ac-fab img{width:34px;height:34px;transition:transform .6s}
.ac-fab:hover img,.ac-fab.is-open img{transform:rotate(90deg)}
.ac-pulse{position:absolute;inset:-1px;border-radius:50%;border:2px solid #e6ff6a;animation:acp 2.4s infinite;pointer-events:none}
.ac-fab.is-open{opacity:0;pointer-events:none;transform:scale(.6)}
@keyframes acp{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(1.55)}}
.ac-scrim{position:fixed;inset:0;z-index:58;background:rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:opacity .3s}
.ac-scrim.show{opacity:1;pointer-events:auto}
.ac-panel{position:fixed;z-index:59;top:12px;right:12px;bottom:12px;width:min(440px,calc(100vw - 24px));display:flex;flex-direction:column;background:#0f1012;color:#e9e9ea;border:1px solid #26272b;border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.6);transform:translateX(calc(100% + 24px));transition:transform .38s cubic-bezier(.2,.8,.2,1);font:14px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;overflow:hidden}
.ac-panel.show{transform:none}
.ac-panel header{display:flex;align-items:center;gap:10px;padding:14px 14px 12px;border-bottom:1px solid #222327;background:linear-gradient(180deg,rgba(230,255,106,.07),transparent)}
.ac-panel header img{width:30px;height:30px}
.ac-panel header div{flex:1;min-width:0}
.ac-panel header b{display:block;font-size:15px}
.ac-panel header small{color:#9a9ba1;font-size:12px}
.ac-ghost{background:none;border:1px solid #2c2d31;color:#cfd0d4;border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}
.ac-ghost:hover{border-color:#e6ff6a;color:#e6ff6a}
.ac-x{background:#1b1c1f;border:0;color:#e9e9ea;width:30px;height:30px;border-radius:50%;font-size:20px;line-height:1;cursor:pointer}
.ac-x:hover{background:#e6ff6a;color:#0b0b0c}
.ac-body{flex:1;overflow-y:auto;padding:16px 14px;display:flex;flex-direction:column;gap:12px;scroll-behavior:smooth}
.ac-hello p{color:#cfd0d4;margin:0 0 12px}
.ac-hello button{display:block;width:100%;text-align:left;margin-bottom:8px;background:#16171a;border:1px solid #26272b;color:#e9e9ea;border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit;transition:border-color .2s,transform .2s}
.ac-hello button:hover{border-color:#e6ff6a;transform:translateX(3px)}
.ac-msg{max-width:92%;padding:10px 13px;border-radius:14px;word-wrap:break-word;animation:acin .25s ease}
@keyframes acin{from{opacity:0;transform:translateY(6px)}}
.ac-msg.user{align-self:flex-end;background:#e6ff6a;color:#0b0b0c;border-bottom-right-radius:4px;white-space:pre-wrap}
.ac-msg.assistant{align-self:flex-start;background:#17181b;border:1px solid #232428;border-bottom-left-radius:4px}
.ac-msg p{margin:0 0 8px}.ac-msg p:last-child{margin:0}
.ac-msg h4{margin:10px 0 6px;font-size:14px;color:#e6ff6a}
.ac-msg ul{margin:0 0 8px;padding-left:18px}
.ac-msg a{color:#e6ff6a;text-decoration:underline;text-underline-offset:2px}
.ac-msg code{background:#0b0b0c;padding:1px 5px;border-radius:5px;font-size:12.5px}
.ac-row{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px;padding:4px 0;border-bottom:1px solid #26272b;font-size:12.5px}
.ac-dots{display:inline-flex;gap:4px}.ac-dots i{width:6px;height:6px;border-radius:50%;background:#e6ff6a;animation:acd 1s infinite}
.ac-dots i:nth-child(2){animation-delay:.15s}.ac-dots i:nth-child(3){animation-delay:.3s}
@keyframes acd{50%{opacity:.25;transform:translateY(-3px)}}
.ac-err{color:#ffb4a8;font-size:13px}.ac-err button{margin-left:6px;background:none;border:1px solid currentColor;color:inherit;border-radius:999px;padding:2px 8px;cursor:pointer}
.ac-input{display:flex;gap:8px;padding:12px;border-top:1px solid #222327}
.ac-input textarea{flex:1;resize:none;max-height:120px;background:#16171a;border:1px solid #2a2b2f;border-radius:12px;color:#e9e9ea;padding:10px 12px;font:inherit;outline:none}
.ac-input textarea:focus{border-color:#e6ff6a}
.ac-input button{background:#e6ff6a;color:#0b0b0c;border:0;border-radius:12px;padding:0 16px;font-weight:600;cursor:pointer}
.ac-input button:disabled{opacity:.4;cursor:default}
.ac-panel footer{padding:0 12px 10px;color:#6f7076;font-size:11px;text-align:center}
@media (max-width:640px){.ac-panel{top:0;right:0;bottom:0;width:100vw;border-radius:0;border:0}.ac-fab{right:14px;bottom:14px;width:54px;height:54px}}
@media (prefers-reduced-motion:reduce){.ac-panel,.ac-fab,.ac-fab img{transition:none}.ac-pulse{animation:none}}
`;
