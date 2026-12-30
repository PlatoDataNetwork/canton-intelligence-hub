import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import manifest from "../../../.lovable/mcp/manifest.json";
import { CopyButton } from "../ui";
import { BASE, MCP_URL, METHODS, TOOL_METHODS, anthropicTools, mcpSetups, openaiTools, pythonClient, toolRunner, typescriptClient } from "./sdk";

const TABS = [["ts", "TypeScript"], ["py", "Python"], ["mcp", "MCP server"], ["tools", "Tool schemas"]] as const;
type Tab = (typeof TABS)[number][0];

function Code({ code, what, file }: { code: string; what: string; file?: string }) {
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
    a.download = file!;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return <><div className="ap-row"><CopyButton text={code} what={what} />{file && <button type="button" className="ap-btn" onClick={save}><Download aria-hidden="true" />Download {file}</button>}</div>
    <pre className="ap-code" tabIndex={0} aria-label={what} translate="no"><code>{code}</code></pre></>;
}

export function AgentSdkPage() {
  const [tab, setTab] = useState<Tab>("ts");
  const [provider, setProvider] = useState<"openai" | "anthropic">("openai");
  const code = useMemo(() => ({ ts: typescriptClient(), py: pythonClient(), openai: openaiTools(), anthropic: anthropicTools(), run: toolRunner() }), []);
  return <main className="ap">
    <PageHeader as="header" className="page-head-inset" eyebrow="Data & API" primary="Agent SDK." secondary="Clients, MCP and tools." lede="Read the Project Registry and Signal Feed from your own code or an AI agent. Every method here is generated from the live API description." />
    <div className="ap-stack">
      <div className="ap-row"><Link to="/api" hash="get-key" className="ap-btn main">Get a free API key</Link><a className="ap-btn" href="/api/public/v2/openapi.json">OpenAPI description</a><Link to="/learn" search={{ guide: "agents" }} className="ap-btn">First steps</Link></div>
      <section className="ap-panel" aria-label="Integration code">
        <div className="ap-tabs" role="tablist" aria-label="Ways to connect">{TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`sdk-${id}`} aria-selected={tab === id} aria-controls="sdk-panel" onClick={() => setTab(id)}>{label}</button>)}</div>
        <div id="sdk-panel" role="tabpanel" aria-labelledby={`sdk-${tab}`} className="ap-stack" style={{ marginTop: 0, gap: 14 }}>
          {tab === "ts" && <><p className="ap-note">Save this as one file and import it. It retries when the API asks you to slow down, and errors carry the API's own code.</p><Code code={code.ts} what="TypeScript client" file="canton-signals.ts" />
            <p className="ap-note">For typed answers, generate types from the same description: <code>npx openapi-typescript {BASE}/v2/openapi.json -o canton-signals-api.d.ts</code></p></>}
          {tab === "py" && <><p className="ap-note">Save this as one file next to your script. It needs the <code>requests</code> package.</p><Code code={code.py} what="Python client" file="canton_signals.py" /></>}
          {tab === "mcp" && <><p className="ap-note">AI assistants that support remote MCP servers can read public Canton snapshots at this address. It needs no key and changes nothing.</p>
            <div className="ap-row"><code>{MCP_URL}</code><CopyButton text={MCP_URL} what="MCP address" /></div>
            {mcpSetups.map((s) => <div key={s.name} className="ap-stack" style={{ gap: 8, marginTop: 4 }}><h3>{s.name}</h3><p className="ap-note">{s.note}</p><Code code={s.code} what={`${s.name} setup`} /></div>)}
            <p className="ap-note">In other assistants, add a custom connector or remote MCP server and paste the address.</p>
            <h3>{manifest.mcp.tools.length} tools on the server</h3>
            <dl className="ap-record">{manifest.mcp.tools.map((t) => <div key={t.name} style={{ display: "contents" }}><dt><code>{t.name}</code></dt><dd>{t.description}</dd></div>)}</dl></>}
          {tab === "tools" && <><p className="ap-note">{TOOL_METHODS.length} read-only function definitions for models that call tools directly. Your code makes the request and keeps the key.</p>
            <div className="ap-row" role="group" aria-label="Schema format"><button type="button" className={`ap-btn${provider === "openai" ? " main" : ""}`} aria-pressed={provider === "openai"} onClick={() => setProvider("openai")}>OpenAI format</button><button type="button" className={`ap-btn${provider === "anthropic" ? " main" : ""}`} aria-pressed={provider === "anthropic"} onClick={() => setProvider("anthropic")}>Anthropic format</button></div>
            <Code code={code[provider]} what={`${provider === "openai" ? "OpenAI" : "Anthropic"} tool schemas`} file={`canton-tools-${provider}.json`} />
            <h3>Run a tool call</h3><Code code={code.run} what="Tool runner" file="canton-tools.mjs" /></>}
        </div>
      </section>
      <section className="ap-panel"><h2>Methods and endpoints</h2><p className="ap-note">Standard keys allow 60 requests a minute and 5,000 a day. Exports don't count towards that.</p>
        <div className="ap-scroll" tabIndex={0} role="region" aria-label="Methods and endpoints"><table className="ap-table"><thead><tr><th scope="col">Method</th><th scope="col">Endpoint</th><th scope="col">What it returns</th></tr></thead><tbody>{METHODS.map((m) => <tr key={m.ts}><td><code>{m.ts}()</code></td><td><code>GET {m.path}</code></td><td style={{ minWidth: 220 }}>{m.about}</td></tr>)}</tbody></table></div>
        <p className="ap-note">Try any of them with your key on the <Link to="/api" className="ap-link">API page</Link>.</p>
      </section>
    </div>
  </main>;
}
