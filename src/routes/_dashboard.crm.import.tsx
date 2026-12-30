import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { crmAdmin } from "@/crm/access";
import { Empty } from "@/crm/ui";
import { importSandboxCrm, type ImportReport } from "@/crm/import-sandbox";

/** One-time copy of the sandbox CRM, for admins. Not in the sidebar; safe to run again (it never duplicates). */
export const Route = createFileRoute("/_dashboard/crm/import")({
  beforeLoad: async () => ({ admin: await crmAdmin() }),
  component: ImportGate,
});

function ImportGate() {
  const { admin } = Route.useRouteContext();
  if (admin) return <ImportPage />;
  return (
    <div className="crm-page">
      <Empty title="Only CRM admins can copy data here">
        <Link to="/crm">Back to the Developer Directory</Link>
      </Empty>
    </div>
  );
}

function ImportPage() {
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setErr(null);
    setReport(null);
    try {
      setReport(
        await importSandboxCrm((s, done, total) => setStep(total ? `${s}: ${done.toLocaleString()} of ${total.toLocaleString()}` : `${s}${done ? `: ${done.toLocaleString()}` : "…"}`)),
      );
      setStep("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="crm-page">
      <div className="crm-head">
        <h1>Copy CRM data from the sandbox</h1>
      </div>
      <p>
        Developers come from the Developers directory. This copies only the sandbox team's work on them (stage, tags,
        follow-ups, notes, activity, tasks and campaigns), matched by GitHub login. Anything already worked on here is
        kept as it is, so running it again adds nothing twice.
      </p>
      <p>
        <button className="crm-btn crm-btn-primary" onClick={() => void run()} disabled={busy}>
          {busy ? "Copying…" : "Copy from sandbox"}
        </button>
      </p>
      {step && <p role="status">{step}</p>}
      {err && (
        <p className="crm-err" role="alert">
          {err}
        </p>
      )}
      {report && (
        <>
          <table className="crm-table" aria-label="Import result">
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">In sandbox</th>
                <th scope="col">Added</th>
                <th scope="col">Already here or duplicate</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(report).map(([k, r]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>{r.source.toLocaleString()}</td>
                  <td>{r.added.toLocaleString()}</td>
                  <td>{r.skipped.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            <Link to="/crm">Open the Developer Directory</Link>
          </p>
        </>
      )}
    </div>
  );
}
