// Floating circle in the bottom-right corner. It carries no state of its own: the
// data-ow-agent attribute lets AgentLauncher's global click listener open the Agent panel.

export function AgentFab() {
  return (
    <>
      <style>{CSS}</style>
      <button
        type="button"
        className="agent-fab"
        data-ow-agent
        aria-label="Open the Agent"
        title="Ask the Agent"
      >
        <img src="/favicon.svg" alt="Canton Signals Agent" />
      </button>
    </>
  );
}

const CSS = `
.agent-fab{position:fixed;right:22px;bottom:22px;z-index:60;width:52px;height:52px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center;transition:transform .25s,opacity .25s}
.agent-fab:hover{transform:translateY(-2px) scale(1.05)}
.agent-fab img{width:52px;height:52px;display:block;transition:transform .6s}
.agent-fab:hover img{transform:rotate(90deg)}
/* On a light screen the lime orb needs a dark disc to read against. */
html[data-theme=light] .agent-fab{background:#0b0b0c;border-radius:50%;box-shadow:0 8px 24px rgba(0,0,0,.28)}
html[data-theme=light] .agent-fab img{filter:brightness(1.4) saturate(1.2)}
@media (max-width:640px){.agent-fab{right:14px;bottom:14px;width:54px;height:54px}}
@media (prefers-reduced-motion:reduce){.agent-fab,.agent-fab img{transition:none}}
`;
