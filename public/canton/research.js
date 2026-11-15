/* Canton Open Intelligence — analyst research workspace.
   Renders the Analyst tab on a project page: a prompt library, a live research
   run (You.com sources + a streamed cited answer), and the history of runs.
   Results live in a store keyed by run id, so switching tabs never loses them. */
(() => {
  const CFG = () => window.CIResearchConfig || { tabs: [], prompts: [], entityLabel: "company" };
  const TABS = () => CFG().tabs || [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => (n == null ? "—" : Number(n).toLocaleString("en-US"));
  const icons = {
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 10v11H3V10h4Zm0 9h10.2a2 2 0 0 0 2-1.6l1.1-6A2 2 0 0 0 18.3 9H14l.7-3.3A2.4 2.4 0 0 0 12.3 3L7 10Z"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 14V3H3v11h4Zm0-9h10.2a2 2 0 0 1 2 1.6l1.1 6a2 2 0 0 1-2 2.4H14l.7 3.3a2.4 2.4 0 0 1-2.4 2.7L7 14Z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    regen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-4M4 4v5h5M4 13a8 8 0 0 0 14.9 4M20 20v-5h-5"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m5 12 14-7-4 14-3-5-7-2Z"/><path d="m12 14 7-9"/></svg>',
  };

  /* ---------- store: runs survive tab switches, reloads and navigation ---------- */
  const mem = {};
  const keyOf = (id) => "ci-research:" + id;
  const MAX_RUNS = 20;

  function store(pid) {
    if (mem[pid]) return mem[pid];
    let s = { runs: {}, order: [] };
    try {
      const raw = localStorage.getItem(keyOf(pid));
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.runs) s = { runs: parsed.runs, order: Array.isArray(parsed.order) ? parsed.order : Object.keys(parsed.runs) };
    } catch { /* corrupt or unavailable storage: start clean */ }
    s.order = s.order.filter((r) => s.runs[r]);
    Object.values(s.runs).forEach((run) => Object.values(run.results || {}).forEach((slot) => {
      if (slot.status === "running") {
        slot.status = "error";
        slot.error = "The stream was interrupted. Your partial research is saved; choose Regenerate to run it again.";
      }
    }));
    return (mem[pid] = s);
  }

  function persist(pid) {
    const s = mem[pid];
    if (!s) return;
    if (s.order.length > MAX_RUNS) {
      const drop = s.order.slice(0, s.order.length - MAX_RUNS);
      drop.forEach((r) => delete s.runs[r]);
      s.order = s.order.slice(-MAX_RUNS);
    }
    try { localStorage.setItem(keyOf(pid), JSON.stringify(s)); } catch { /* quota: keep in memory */ }
  }

  const rid = () => Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-4);

  function slotOf(run, tabKey) {
    const slot = run.results[tabKey] ||= { sources: [], answer: "", status: "idle", error: "", phase: "searching" };
    slot.sources ||= [];
    slot.answer ||= "";
    slot.error ||= "";
    return slot;
  }

  function newRun(pid, question, tabKey) {
    const s = store(pid), id = rid();
    s.runs[id] = { id, question, tab: tabKey, createdAt: new Date().toISOString(), results: {} };
    s.order.push(id);
    persist(pid);
    return s.runs[id];
  }

  /* ---------- project fields, mapped through the config ---------- */
  function fields(C) {
    const p = C.p, cfg = CFG(), f = cfg.fields || {};
    const site = (p.links || []).find((l) => l.type === "website");
    return {
      name: String(p[(f.name || "name")] || p.name || "this project"),
      ticker: String(p[(f.ticker || "ticker")] || p.ticker || ""),
      website: String(site?.url || p[(f.website || "website")] || p.website || ""),
      sector: String(p[(f.sector || "sector")] || (p.categories && p.categories[0]) || (p.roles && p.roles[0]) || ""),
      summary: String(p[(f.summary || "summary")] || p.tagline?.text || (p.descriptions && p.descriptions[0]?.text) || ""),
    };
  }

  function fill(text, f) {
    return String(text)
      .replace(/\{name\}/g, f.name)
      .replace(/\{ticker\}/g, f.ticker)
      .replace(/\{website\}/g, f.website)
      .replace(/\{sector\}/g, f.sector)
      .trim();
  }

  /* ---------- tiny markdown + citation renderer ---------- */
  function inline(text, sources) {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/`(.+?)`/g, "<code>$1</code>")
      .replace(/\[(\d+)\]/g, (m, n) => {
        const src = sources[Number(n) - 1];
        return src
          ? `<a class="an-cite" data-i="${Number(n) - 1}" href="${esc(src.url)}" target="_blank" rel="noopener noreferrer">[${n}]</a>`
          : m;
      });
  }

  function markdown(text, sources) {
    /* Shared safe renderer (src/lib/markdown.ts): tables, nested lists, code, quotes, links, citations. */
    if (window.CIMarkdown) return window.CIMarkdown.toHtml(String(text || ""), { sources, citeClass: "an-cite", headingBase: 3 });
    return String(text || "")
      .split(/\n{2,}/)
      .map((block) => {
        const lines = block.split("\n");
        if (/^#{1,4}\s/.test(block)) return `<h4>${inline(lines[0].replace(/^#{1,4}\s/, ""), sources)}</h4>`;
        if (lines.length && lines.every((l) => /^\s*[-*•]\s+/.test(l)))
          return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*•]\s+/, ""), sources)}</li>`).join("")}</ul>`;
        return `<p>${inline(block, sources).replace(/\n/g, "<br>")}</p>`;
      })
      .join("");
  }

  /* ---------- views ---------- */
  function hero(C, slot) {
    const f = fields(C), s = store(C.id), p = C.p || {};
    const logo = typeof p.logo === "string" ? p.logo : p.logo?.url;
    const runs = s.order.length;
    const srcTotal = s.order.reduce((n, id) => n + Object.values(s.runs[id]?.results || {}).reduce((m, r) => m + (r.sources?.length || 0), 0), 0);
    const last = runs ? s.runs[s.order[runs - 1]]?.createdAt : null;
    const phase = !slot ? "" : slot.status === "running" ? (slot.phase === "searching" ? "Searching" : slot.phase === "writing" ? "Writing" : "Reading") : slot.status === "done" ? "Complete" : slot.status === "error" ? "Needs attention" : "";
    const tone = !slot ? "" : slot.status === "running" ? "t-blue" : slot.status === "done" ? "t-good" : slot.status === "error" ? "t-warn" : "";
    return `<header class="an-hero">
      <a class="an-back" href="/app/project/${encodeURIComponent(C.id)}" data-profile><span aria-hidden="true">←</span> ${esc(f.name)} profile</a>
      <div class="an-id">
        <span class="an-logo" aria-hidden="true">${logo ? `<img src="${esc(CIH.abs ? CIH.abs(logo) : logo)}" alt="" onerror="this.parentNode.textContent='${esc(f.name.slice(0, 1))}'">` : esc(f.name.slice(0, 1))}</span>
        <div class="an-id-t">
          <span class="an-eyebrow"><i class="an-live" aria-hidden="true"></i>Analyst · source-cited research</span>
          <h1>${esc(f.name)}</h1>
          <div class="an-meta">${f.sector ? `<span class="an-chip">${esc(f.sector)}</span>` : ""}${f.ticker ? `<span class="an-chip">${esc(f.ticker)}</span>` : ""}${f.website ? `<span class="an-chip">${esc(f.website.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</span>` : ""}${phase ? `<span class="an-chip ${tone}" role="status">${phase}</span>` : ""}</div>
        </div>
      </div>
      ${f.summary ? `<p class="an-summary">${esc(f.summary.slice(0, 260))}</p>` : ""}
      <dl class="an-kpis">
        <div><dt>Research runs</dt><dd>${num(runs)}</dd></div>
        <div><dt>Sources collected</dt><dd>${num(srcTotal)}</dd></div>
        <div><dt>Research areas</dt><dd>${num(TABS().length)}</dd></div>
        <div><dt>Last run</dt><dd>${last ? esc(new Date(last).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })) : "—"}</dd></div>
      </dl>
    </header>`;
  }

  function subTabs(C, run, tabKey) {
    return `<div class="an-subtabs" role="tablist" aria-label="Research angles">${TABS()
      .map((t) => {
        const st = run?.results[t.key]?.status;
        return `<button type="button" role="tab" aria-selected="${t.key === tabKey}" class="${t.key === tabKey ? "on" : ""}" data-subtab="${esc(t.key)}">${esc(t.label)}${st === "running" ? '<i class="an-spin"></i>' : st === "error" ? '<i class="an-dot bad"></i>' : ""}</button>`;
      })
      .join("")}</div>`;
  }

  function sourceCard(s, i) {
    const host = s.host || "source";
    return `<article class="an-src" id="an-src-${i}" data-i="${i}" aria-label="Source ${i + 1}: ${esc(s.title || host)}">
      <header><span class="an-src-n" aria-hidden="true">${i + 1}</span>${s.favicon ? `<img src="${esc(s.favicon)}" alt="" loading="lazy" onerror="this.remove()">` : '<span class="an-src-glyph"></span>'}
        <b>${esc(host)}</b>${s.kind === "news" ? '<span class="an-kind">news</span>' : ""}${s.age ? `<span class="an-age">${esc(s.age)}</span>` : ""}</header>
      <a class="an-src-title" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || host)}</a>
      <p>${esc(s.description || "")}</p>
    </article>`;
  }

  function sourcesRail(slot) {
    if (slot.status === "idle" || (slot.status === "running" && !slot.sources.length))
      return `<div class="an-srcs">${[0, 1, 2, 3].map(() => '<div class="an-skel"><i></i><i></i><i></i></div>').join("")}</div>`;
    if (!slot.sources.length) return `<p class="an-none">No web results came back for this question.</p>`;
    return `<div class="an-srcs">${slot.sources.map(sourceCard).join("")}</div>`;
  }

  function answerPane(run, tabKey, slot) {
    if (tabKey === "sources")
      return `<div class="an-answer" id="anAnswer"><h3>What was found</h3><p class="an-none">${slot.sources.length} source${slot.sources.length === 1 ? "" : "s"} collected for this question. Each card links to the original page.</p></div>`;
    if (!slot.answer && slot.status === "running") {
      const message = slot.phase === "searching" ? "Finding public sources…" : `Reading ${slot.sources.length || "the"} sources and preparing the analysis…`;
      return `<div class="an-answer" id="anAnswer" aria-live="polite"><div class="an-progress" aria-hidden="true">${["Searching", "Reading", "Writing"].map((st, k) => `<span class="${k <= (slot.phase === "searching" ? 0 : slot.phase === "writing" ? 2 : 1) ? "on" : ""}">${st}</span>`).join("")}</div><div class="an-skel-lines" aria-hidden="true"><i></i><i></i><i></i></div><p class="an-thinking" role="status"><span class="an-stream-pulse"></span>${esc(message)}<i class="an-caret"></i></p></div>`;
    }
    if (!slot.answer && slot.status === "error")
      return `<div class="an-answer an-bad" id="anAnswer" role="alert"><h3>Could not finish</h3><p>${esc(slot.error || "The research model did not answer.")}</p><button type="button" class="an-btn" data-act="regen">Try again</button></div>`;
    if (!slot.answer)
      return `<div class="an-answer" id="anAnswer"><p class="an-none">Nothing has been written for this angle yet.</p></div>`;
    const interrupted = slot.status === "error" ? `<div class="an-inline-error"><p>${esc(slot.error)}</p><button type="button" class="an-btn" data-act="regen">Regenerate</button></div>` : "";
    return `<div class="an-answer" id="anAnswer" aria-live="polite">${markdown(slot.answer, slot.sources)}${slot.status === "running" ? '<i class="an-caret"></i>' : ""}${interrupted}</div>`;
  }

  function sourceChips(slot, expanded) {
    if (!expanded || !slot.sources.length) return "";
    return `<section class="an-source-collection" id="anSourceCollection"><h3>Sources</h3><div class="an-source-chips">${slot.sources.map((s, i) => `<a class="an-source-chip" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.title || s.host)}">${s.favicon ? `<img src="${esc(s.favicon)}" alt="" loading="lazy" onerror="this.remove()">` : '<span class="an-src-glyph"></span>'}<span><b>${i + 1}</b> ${esc(s.title || s.host)}</span></a>`).join("")}</div></section>`;
  }

  function reportFooter(C, run, tabKey, slot) {
    if (slot.status !== "done") return "";
    const expanded = C.state.analystSourceList !== false;
    const when = new Date(slot.completedAt || run.createdAt).toLocaleString("en-US", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    return `<footer class="an-report-footer">
      <div class="an-signature"><span>— <b>infiniti</b> research.</span><time>Generated ${esc(when)}</time></div>
      <div class="an-report-toolbar">
        <div class="an-report-actions">
          <button type="button" class="an-icon-btn ${slot.feedback === "up" ? "selected" : ""}" data-act="like" aria-label="Helpful answer" title="Helpful answer" aria-pressed="${slot.feedback === "up"}">${icons.up}</button>
          <button type="button" class="an-icon-btn ${slot.feedback === "down" ? "selected" : ""}" data-act="dislike" aria-label="Unhelpful answer" title="Unhelpful answer" aria-pressed="${slot.feedback === "down"}">${icons.down}</button>
          <button type="button" class="an-icon-btn" data-act="copy" aria-label="Copy answer" title="Copy answer">${icons.copy}</button>
          <button type="button" class="an-icon-btn" data-act="regen" aria-label="Regenerate answer" title="Regenerate answer">${icons.regen}</button>
          <span class="an-action-status" role="status">${esc(C.state.analystActionNote || "")}</span>
        </div>
        <button type="button" class="an-sources-toggle" data-act="sources" aria-expanded="${expanded}" aria-controls="anSourceCollection">${icons.globe}${num(slot.sources.length)} source${slot.sources.length === 1 ? "" : "s"}</button>
      </div>
      ${sourceChips(slot, expanded)}
    </footer>`;
  }

  function askComposer(C, kind) {
    const f = fields(C);
    return `<div class="an-ask-wrap ${kind === "run" ? "an-run-ask" : ""}">
      <div class="an-ask">
        <input type="search" maxlength="500" placeholder="Ask me anything about ${esc(f.name)}…" aria-label="Ask a research question about ${esc(f.name)}">
        <button type="button" class="an-send" aria-label="Run research">${icons.send}</button>
      </div>
      <p class="an-disclaimer">AI-generated research is for informational purposes only · Not investment advice</p>
    </div>`;
  }

  function historyPanel(C, s, activeId) {
    const runs = s.order.slice().reverse().map((id) => s.runs[id]).filter(Boolean);
    if (!runs.length) return "";
    return `<details class="an-history" ${C.state.analystHistory ? "open" : ""}><summary>Past research for ${esc(C.p.name)} <span>(${runs.length})</span></summary>
      <ul>${runs
        .map(
          (r) => `<li><button type="button" class="${r.id === activeId ? "on" : ""}" data-run="${esc(r.id)}"><b>${esc(r.question)}</b><span>${new Date(r.createdAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} · #${esc(r.id)}</span></button></li>`,
        )
        .join("")}</ul></details>`;
  }

  function libraryView(C) {
    const f = fields(C), cfg = CFG(), s = store(C.id);
    const active = TABS().some((t) => t.key === C.state.analystLibraryTab) ? C.state.analystLibraryTab : "overview";
    C.state.analystLibraryTab = active;
    const prompts = (cfg.prompts || []).filter((p) => p.tab === active);
    const notes = {
      overview: `Where ${f.name} stands, what it does, and who uses it.`,
      news: `Recent announcements, partnerships and product changes from ${f.name}.`,
      financials: `Funding, valuation, revenue and token economics for ${f.name}.`,
      competitors: `The alternatives buyers compare with ${f.name}.`,
      risks: `Technical, commercial, regulatory and security risks around ${f.name}.`,
      sources: `Primary documents and official evidence for reviewing ${f.name}.`,
    };
    return `<div class="an-lib">
      ${hero(C, null)}
      <section class="an-panel an-compose" aria-label="Ask a research question">
        <h2 class="an-panel-h">Ask the Analyst</h2>
        ${askComposer(C, "library")}
      </section>
      <div class="an-lib-top">
        <button type="button" class="an-history-btn" data-act="history" ${s.order.length ? "" : "disabled"} aria-label="Show research history">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>
          History${s.order.length ? ` <span>${s.order.length}</span>` : ""}
        </button>
        ${C.state.analystHistory ? historyPanel(C, s, null) : ""}
      </div>
      <div class="an-lib-intro">
        <span class="an-lib-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 3h8M8 21h8M9 3c0 5 6 5 6 9s-6 4-6 9M15 3c0 5-6 5-6 9s6 4 6 9"></path></svg></span>
        <p>Source-cited intelligence on ${esc(f.name)}, its market and its competitors.<br>Pick a research area, launch a prompt, or ask your own question below.</p>
      </div>
      <div class="an-areas" role="tablist" aria-label="Research areas">${TABS().map((t) => `<button type="button" role="tab" aria-selected="${t.key === active}" class="${t.key === active ? "on" : ""}" data-library-tab="${esc(t.key)}">${esc(t.label)}</button>`).join("")}</div>
      <p class="an-area-note">${esc(notes[active] || `Research ${f.name}`)}</p>
      <div class="an-cards">${prompts.map((p) => `<button type="button" class="an-card" data-prompt="${esc(p.id)}" style="--i:${(cfg.prompts || []).indexOf(p)}">
        <span class="an-tag">${esc(f.name)} · ${esc(p.tag)}</span><span class="an-text">${esc(fill(p.text, f))}</span><span class="an-card-foot">Generate analysis <span>→</span></span></button>`).join("")}</div>
      ${cfg.generateAiPrompts ? `<section class="an-suggestions" id="anAiGroup"><div class="an-cards" id="anAiCards">${[0, 1, 2].map(() => '<div class="an-card skel"><i class="an-skel-line"></i><i class="an-skel-line w"></i></div>').join("")}</div></section>` : ""}
      ${cfg.generateAiPrompts ? `<div class="an-lib-actions"><button type="button" class="an-btn" data-act="refresh-prompts"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-4M4 4v5h5M4 13a8 8 0 0 0 14.9 4M20 20v-5h-5"></path></svg>Regenerate prompts</button></div>` : ""}
    </div>`;
  }

  function runView(C, run, tabKey) {
    const slot = slotOf(run, tabKey);
    return `<div class="an-run">
      ${hero(C, slot)}
      <div class="an-head">
        <div class="an-q"><span class="an-eyebrow">Research #${esc(run.id)} · ${esc(new Date(run.createdAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }))}</span><h2>${esc(run.question)}</h2></div>
        <div class="an-actions">
          <button type="button" class="an-btn" data-act="new">Start new research</button>
          <button type="button" class="an-btn" data-act="copy">Copy</button>
          <button type="button" class="an-btn" data-act="regen" ${slot.status === "running" ? "disabled" : ""}>Regenerate</button>
          <button type="button" class="an-btn" data-act="export">Export markdown</button>
        </div>
      </div>
      ${subTabs(C, run, tabKey)}
      <div class="an-grid">
        <section class="an-col an-col-report" aria-label="Analysis">
          <div id="anAnswerMount">${answerPane(run, tabKey, slot)}</div>
          ${reportFooter(C, run, tabKey, slot)}
          ${slot.status === "done" && slot.answer ? followUps(C, run) : ""}
          ${askComposer(C, "run")}
        </section>
        <aside class="an-col an-col-src" aria-label="Research sources"><h3 class="an-col-h">Sources <span>${num(slot.sources.length)}</span></h3><div id="anSourceRail">${sourcesRail(slot)}</div></aside>
      </div>
    </div>`;
  }

  function followUps(C, run) {
    const f = fields(C), used = new Set(store(C.id).order.map((id) => store(C.id).runs[id].question));
    const next = (CFG().prompts || [])
      .filter((p) => !used.has(fill(p.text, f)) && p.tab !== "sources")
      .sort((a, b) => Number(b.tab === run.tab) - Number(a.tab === run.tab))
      .slice(0, 3);
    if (!next.length) return "";
    return `<section class="an-follow"><h3>You may also want to ask</h3><div class="an-follow-list">${next
      .map((p) => `<button type="button" class="an-follow-row" data-prompt="${esc(p.id)}"><span>${esc(fill(p.text, f))}</span><span class="an-follow-ask">Ask <b>→</b></span></button>`)
      .join("")}</div></section>`;
  }

  function view(C) {
    const s = store(C.id);
    if (C.state.analystMode === "library" || !C.state.analystRun || !s.runs[C.state.analystRun]) return libraryView(C);
    const run = s.runs[C.state.analystRun];
    const tabKey = TABS().some((t) => t.key === C.state.analystTab) ? C.state.analystTab : run.tab;
    return runView(C, run, tabKey);
  }

  /* ---------- streaming ---------- */
  let version = 0;
  const running = new Set();
  const streamPaints = new Map(), streamSaves = new Map();

  function paint(C) {
    const mount = document.getElementById("companyContent");
    if (!mount || C.state.companyTab !== "analyst") return;
    mount.innerHTML = view(C);
    bind(C);
  }

  function bindCitations(mount) {
    mount.querySelectorAll(".an-cite").forEach((a) => {
      a.onmouseenter = () => document.getElementById(`an-src-${a.dataset.i}`)?.classList.add("pulse");
      a.onmouseleave = () => document.getElementById(`an-src-${a.dataset.i}`)?.classList.remove("pulse");
      a.onclick = (e) => e.stopPropagation();
    });
  }

  function paintStreamAnswer(C, run, tabKey, slot) {
    const mount = document.getElementById("anAnswerMount");
    if (!mount) return;
    mount.innerHTML = answerPane(run, tabKey, slot);
    bindCitations(mount);
  }

  function paintStreamSources(slot) {
    const rail = document.getElementById("anSourceRail");
    if (rail) rail.innerHTML = sourcesRail(slot);
    const count = document.querySelector(".an-col-h span");
    if (count) count.textContent = num(slot.sources.length);
  }

  function queueStreamPaint(C, run, tabKey, slot, same) {
    const key = run.id + tabKey;
    if (!streamPaints.has(key)) {
      streamPaints.set(key, setTimeout(() => {
        streamPaints.delete(key);
        if (same()) paintStreamAnswer(C, run, tabKey, slot);
      }, 40));
    }
    if (!streamSaves.has(key)) {
      streamSaves.set(key, setTimeout(() => {
        streamSaves.delete(key);
        persist(C.id);
      }, 500));
    }
  }

  function clearStreamTimers(key) {
    clearTimeout(streamPaints.get(key));
    clearTimeout(streamSaves.get(key));
    streamPaints.delete(key);
    streamSaves.delete(key);
  }

  async function runTab(C, run, tabKey) {
    const slot = slotOf(run, tabKey), key = run.id + tabKey;
    if (running.has(key)) return;
    running.add(key);
    slot.status = "running";
    slot.phase = "searching";
    slot.error = "";
    delete slot.completedAt;
    persist(C.id);
    paint(C);

    /* Switching tabs only pauses painting. The stream and its saved run continue. */
    const same = () => C.state.companyTab === "analyst" && C.state.analystRun === run.id && C.state.analystTab === tabKey;
    try {
      const sres = await fetch("/api/public/research-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: run.question }),
      });
      const sj = await sres.json().catch(() => null);
      if (!sres.ok || !Array.isArray(sj?.sources)) throw new Error(sj?.error || "Web search could not be reached. Try again in a moment.");
      slot.sources = sj.sources;
      slot.phase = "reading";
      persist(C.id);
      if (same()) {
        paintStreamSources(slot);
        paintStreamAnswer(C, run, tabKey, slot);
      }

      if (TABS().find((t) => t.key === tabKey)?.answer !== false) {
        const res = await fetch("/api/public/research", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId: C.id, tab: tabKey, question: run.question, project: fields(C), sources: sj.sources }),
        });
        if (!res.ok || !res.body) {
          const j = await res.json().catch(() => null);
          throw new Error(j?.error || `Research request failed (HTTP ${res.status}).`);
        }
        const reader = res.body.getReader(), dec = new TextDecoder();
        let buf = "";
        const consume = (line) => {
          if (!line.trim()) return;
          let ev;
          try { ev = JSON.parse(line); } catch { return; }
          if (ev.type === "sources") {
            slot.sources = Array.isArray(ev.sources) ? ev.sources : slot.sources;
            if (same()) paintStreamSources(slot);
          } else if (ev.type === "status") slot.phase = ev.status || "reading";
          else if (ev.type === "delta") { slot.answer += ev.text || ""; slot.phase = "writing"; }
          else if (ev.type === "error") {
            slot.error = ev.message || "Research failed.";
            slot.status = "error";
            slot.completedAt = new Date().toISOString();
          } else if (ev.type === "done") {
            slot.status = "done";
            slot.completedAt = new Date().toISOString();
          }
          if (same()) queueStreamPaint(C, run, tabKey, slot, same);
        };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl);
            buf = buf.slice(nl + 1);
            consume(line);
          }
        }
        buf += dec.decode();
        if (buf.trim()) consume(buf);
      }
      if (slot.status === "running") {
        slot.status = "done";
        slot.completedAt = new Date().toISOString();
      }
      if (slot.status === "done" && TABS().find((t) => t.key === tabKey)?.answer !== false && !slot.answer.trim()) {
        slot.status = "error";
        slot.error = "The research model returned an empty answer. Choose Regenerate to try again.";
      }
    } catch (e) {
      slot.error = e instanceof Error ? e.message : "Research failed.";
      slot.status = "error";
      slot.completedAt = new Date().toISOString();
    }
    running.delete(key);
    clearStreamTimers(key);
    persist(C.id);
    if (same()) paint(C);
  }

  /* ---------- actions ---------- */
  function startRun(C, question, tabKey) {
    const q = String(question || "").trim().slice(0, 500);
    if (!q) return;
    const run = newRun(C.id, q, tabKey || "overview");
    C.state.analystRun = run.id;
    C.state.analystTab = run.tab;
    C.state.analystMode = "run";
    const hash = `#/project/${encodeURIComponent(C.id)}?tab=analyst&r=${run.id}`;
    /* Update the deep link without a second hash-route render. The run view is
       painted by runTab, and no navigation is needed when streaming finishes. */
    if (CIH.hash !== hash) CIH.quiet(hash);
    runTab(C, run, run.tab);
  }

  async function loadSuggestions(C) {
    const group = document.getElementById("anAiGroup"), cards = document.getElementById("anAiCards");
    if (!group || !cards) return;
    const v = version;
    try {
      const res = await fetch("/api/public/research-suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: C.id, project: fields(C) }),
      });
      const data = await res.json().catch(() => null);
      const active = C.state.analystLibraryTab || "overview";
      const prompts = (Array.isArray(data?.prompts) ? data.prompts : []).filter((p) => (p.tab || "overview") === active);
      if (version !== v || active !== (C.state.analystLibraryTab || "overview") || !document.getElementById("anAiCards")) return;
      if (!prompts.length) { group.remove(); return; }
      cards.innerHTML = prompts
        .map(
          (p, i) => `<button type="button" class="an-card ai" data-ai="${i}" style="--i:${i}"><span class="an-tag">${esc(fields(C).name)} · ${esc(p.tag || p.category || "Suggested")}</span><span class="an-text">${esc(p.text)}</span><span class="an-card-foot">Generate analysis <span>→</span></span></button>`,
        )
        .join("");
      const holder = document.getElementById("anAiCards");
      holder.querySelectorAll(".an-card.ai").forEach((b) => {
        const p = prompts[Number(b.dataset.ai)];
        b.onclick = () => startRun(C, p.text, p.tab || "overview");
      });
    } catch {
      if (document.getElementById("anAiGroup")) document.getElementById("anAiGroup").remove();
    }
  }

  function exportRun(C, run) {
    const lines = [`# ${C.p.name} — research #${run.id}`, "", `Question: ${run.question}`, `Run: ${run.createdAt}`, ""];
    TABS().forEach((t) => {
      const slot = run.results[t.key];
      if (!slot || (!slot.answer && !slot.sources.length)) return;
      lines.push(`## ${t.label}`, "", slot.answer || "(no answer)", "", "### Sources", "");
      slot.sources.forEach((s, i) => lines.push(`[${i + 1}] ${s.title} — ${s.url}`));
      lines.push("");
    });
    if (window.CIDisclosure) lines.push(window.CIDisclosure.markdown());
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${C.p.id}-research-${run.id}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.cssText = "position:fixed;opacity:0;pointer-events:none";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      if (!ok) throw new Error("Copy failed");
    }
  }

  function actionResult(button, message) {
    if (button.classList.contains("an-icon-btn")) {
      const status = document.querySelector(".an-action-status");
      if (status) {
        status.textContent = message;
        setTimeout(() => { if (status.isConnected) status.textContent = ""; }, 1600);
      }
      return;
    }
    const original = button.textContent;
    button.textContent = message;
    setTimeout(() => { if (button.isConnected) button.textContent = original; }, 1400);
  }

  function bind(C) {
    const mount = document.getElementById("companyContent");
    if (!mount) return;

    mount.querySelectorAll("[data-subtab]").forEach((b) => {
      b.onclick = () => {
        const key = b.dataset.subtab;
        if (key === C.state.analystTab) return;
        C.state.analystTab = key;
        const run = store(C.id).runs[C.state.analystRun];
        paint(C);
        if (run && !run.results[key]) runTab(C, run, key);
      };
    });

    mount.querySelectorAll("[data-profile]").forEach((a) => {
      a.onclick = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); CIH.hash = `#/project/${encodeURIComponent(C.id)}`; };
    });

    mount.querySelectorAll("[data-library-tab]").forEach((b) => {
      b.onclick = () => {
        C.state.analystLibraryTab = b.dataset.libraryTab;
        version++;
        paint(C);
      };
    });

    mount.querySelectorAll("[data-prompt]").forEach((b) => {
      b.onclick = () => {
        const p = (CFG().prompts || []).find((x) => x.id === b.dataset.prompt);
        if (p) startRun(C, fill(p.text, fields(C)), p.tab);
      };
    });

    mount.querySelectorAll(".an-ask").forEach((box) => {
      const ask = box.querySelector("input"), go = box.querySelector(".an-send");
      if (!ask || !go) return;
      const submit = () => { const q = ask.value.trim(); if (q) startRun(C, q, "overview"); };
      go.onclick = submit;
      ask.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } };
    });

    const s = store(C.id), run = s.runs[C.state.analystRun];
    mount.querySelectorAll("[data-run]").forEach((b) => {
      b.onclick = () => {
        C.state.analystRun = b.dataset.run;
        C.state.analystMode = "run";
        const r = s.runs[b.dataset.run];
        C.state.analystTab = r?.tab || "overview";
        CIH.hash = `#/project/${encodeURIComponent(C.id)}?tab=analyst&r=${b.dataset.run}`;
      };
    });

    mount.querySelectorAll("[data-act]").forEach((b) => {
      b.onclick = async () => {
        const act = b.dataset.act;
        if (act === "history") { C.state.analystHistory = !C.state.analystHistory; paint(C); return; }
        if (act === "refresh-prompts") { version++; paint(C); return; }
        if (act === "new") {
          C.state.analystMode = "library";
          C.state.analystRun = null;
          const hash = `#/project/${encodeURIComponent(C.id)}?tab=analyst&new=1`;
          if (CIH.hash !== hash) CIH.hash = hash; else paint(C);
          return;
        }
        if (!run) return;
        const key = C.state.analystTab, slot = slotOf(run, key);
        if (act === "export") { exportRun(C, run); actionResult(b, "Exported"); return; }
        if (act === "sources") { C.state.analystSourceList = C.state.analystSourceList === false; paint(C); return; }
        if (act === "like" || act === "dislike") {
          const value = act === "like" ? "up" : "down";
          slot.feedback = slot.feedback === value ? "" : value;
          slot.feedbackAt = new Date().toISOString();
          C.state.analystActionNote = slot.feedback ? "Feedback saved" : "Feedback removed";
          persist(C.id);
          paint(C);
          setTimeout(() => {
            C.state.analystActionNote = "";
            const status = document.querySelector(".an-action-status");
            if (status) status.textContent = "";
          }, 1600);
          return;
        }
        if (act === "copy") {
          const sourceText = slot.sources.map((s, i) => `[${i + 1}] ${s.title} — ${s.url}`).join("\n");
          try {
            await copyText(`${run.question}\n\n${slot.answer || sourceText}`);
            actionResult(b, "Copied");
          } catch { actionResult(b, "Copy failed"); }
          return;
        }
        if (act === "regen") {
          if (running.has(run.id + key)) return;
          run.results[key] = { sources: [], answer: "", status: "idle", error: "", phase: "searching" };
          runTab(C, run, key);
        }
      };
    });

    bindCitations(mount);

    if (document.getElementById("anAiGroup")) loadSuggestions(C);
  }

  function render(context) {
    const C = context;
    const s = store(C.id);
    const wanted = C.state.analystRun && s.runs[C.state.analystRun] ? C.state.analystRun : null;
    C.state.analystRun = wanted || (C.state.analystMode === "library" ? null : s.order[s.order.length - 1] || null);
    if (!C.state.analystRun) C.state.analystMode = "library";
    const run = C.state.analystRun ? s.runs[C.state.analystRun] : null;
    if (run && !TABS().some((t) => t.key === C.state.analystTab)) C.state.analystTab = run.tab;
    const mount = document.getElementById("companyContent");
    if (!mount) return;
    version++;
    mount.innerHTML = view(C);
    bind(C);
  }

  window.CIResearch = { render, start: startRun, store };
})();
