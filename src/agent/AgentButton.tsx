// The header's "Agent" button. It carries no state: AgentLauncher listens for clicks on any [data-ow-agent] element.
export function AgentButton() {
  return (
    <button type="button" className="site-pill owa-btn" data-ow-agent="" aria-haspopup="dialog" aria-expanded="false" title="Ask the Canton Agent">
      Agent <i className="site-dot" aria-hidden="true" />
    </button>
  );
}
