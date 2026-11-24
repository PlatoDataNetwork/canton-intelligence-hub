/** Same spinner + caption as the site's research/company loaders. */
export function BriefingLoader({ title = "Loading Infiniti Briefing", text = "Opening the full signal…" }: { title?: string; text?: string }) {
  return (
    <div className="cs-loading" aria-busy="true" role="status">
      <span className="cs-loader" />
      <div><b>{title}</b><p>{text}</p></div>
    </div>
  );
}
