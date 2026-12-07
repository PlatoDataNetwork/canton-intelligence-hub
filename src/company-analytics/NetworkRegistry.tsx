import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addCompanyNetwork, setCompanyNetworkActive } from "./company-intelligence.functions";
import type { CompanyNetwork, RegistryCompany } from "./types";

export function NetworkRegistry({ networks, companies, onChanged, readOnly = false }: { networks: CompanyNetwork[]; companies: RegistryCompany[]; onChanged: () => Promise<unknown>; readOnly?: boolean }) {
  const [companySlug, setCompanySlug] = useState("canton-signals");
  const [cidr, setCidr] = useState("");
  const [label, setLabel] = useState("");
  const [source, setSource] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const companyName = (slug: string) => companies.find((company) => company.id === slug)?.name ?? slug;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await addCompanyNetwork({ data: { companySlug, cidr, label, source, ...(notes ? { notes } : {}) } });
      setCidr(""); setLabel(""); setSource(""); setNotes("");
      setMessage("Verified company network saved.");
      await onChanged();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The network could not be saved.");
    } finally { setBusy(false); }
  };

  const toggle = async (network: CompanyNetwork) => {
    setBusy(true);
    try { await setCompanyNetworkActive({ data: { id: network.id, active: !network.active } }); await onChanged(); }
    finally { setBusy(false); }
  };

  return (
    <section className="rounded-xl border border-border bg-card/40 p-5">
      <h2 className="text-base font-semibold text-foreground">Verified company IP registry</h2>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">Add only CIDR ranges verified from company documentation or direct confirmation. Website hosting addresses are not visitor networks and must not be inferred as such.</p>
      {!readOnly && <form onSubmit={submit} className="mt-5 grid gap-3 md:grid-cols-2">
        <label className="text-xs text-muted-foreground">Registry company
          <select value={companySlug} onChange={(event) => setCompanySlug(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">CIDR range
          <Input required value={cidr} onChange={(event) => setCidr(event.target.value)} placeholder="192.0.2.0/24" className="mt-1" />
        </label>
        <label className="text-xs text-muted-foreground">Network label
          <Input required minLength={2} maxLength={120} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="London office" className="mt-1" />
        </label>
        <label className="text-xs text-muted-foreground">Verification source
          <Input required minLength={2} maxLength={240} value={source} onChange={(event) => setSource(event.target.value)} placeholder="Company confirmation, 7 Dec 2026" className="mt-1" />
        </label>
        <label className="text-xs text-muted-foreground md:col-span-2">Governance notes (optional)
          <Input maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Owner, review date or handling restriction" className="mt-1" />
        </label>
        <div className="md:col-span-2"><Button disabled={busy} type="submit">{busy ? "Saving…" : "Add verified network"}</Button></div>
      </form>}
      {message && <p className="mt-3 text-sm text-muted-foreground" role="status">{message}</p>}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs text-muted-foreground"><tr className="border-b border-border"><th className="py-2 pr-3 font-medium">Company</th><th className="py-2 pr-3 font-medium">CIDR</th><th className="py-2 pr-3 font-medium">Label / source</th><th className="py-2 pr-3 font-medium">Status</th>{!readOnly && <th className="py-2 font-medium">Action</th>}</tr></thead>
          <tbody>{networks.map((network) => <tr key={network.id} className="border-b border-border/60">
            <td className="py-3 pr-3 text-foreground">{companyName(network.company_slug)}</td><td className="py-3 pr-3 font-mono text-xs text-foreground">{network.cidr}</td>
            <td className="max-w-64 py-3 pr-3 text-muted-foreground"><span className="block text-foreground">{network.label}</span>{network.source}</td>
            <td className="py-3 pr-3 text-muted-foreground">{network.active ? "Active" : "Disabled"}</td>
            {!readOnly && <td className="py-3"><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void toggle(network)}>{network.active ? "Disable" : "Reactivate"}</Button></td>}
          </tr>)}</tbody>
        </table>
        {!networks.length && <p className="py-6 text-sm text-muted-foreground">No verified company networks have been registered yet.</p>}
      </div>
    </section>
  );
}
