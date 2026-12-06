// Pure builder for a Registry company page's search metadata and Schema.org JSON-LD.
// Only publishes facts the Registry snapshot already carries; never invents values.

type Fact = { value?: unknown };
type Link = { type?: string; url?: string };
export type RegistryProject = {
  id: string;
  name: string;
  website?: string | null;
  logo?: string | null;
  tagline?: { text?: string } | null;
  descriptions?: { text?: string }[];
  links?: Link[];
  facts?: Record<string, Fact>;
  categories?: string[];
  roles?: string[];
};

export type ProjectSeo = {
  title: string;
  description: string;
  url: string;
  jsonLd: Record<string, unknown>;
};

const SITE = "https://canton.w3ai.io";
const SAME_AS = new Set(["x", "linkedin", "github", "discord", "telegram"]);

const fact = (p: RegistryProject, k: string) => {
  const v = p.facts?.[k]?.value;
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
};

/** Trims to whole words within max characters. */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const i = cut.lastIndexOf(" ");
  return `${(i > 40 ? cut.slice(0, i) : cut).replace(/[,;:.\s]+$/, "")}…`;
}

export function buildProjectSeo(p: RegistryProject): ProjectSeo {
  const url = `${SITE}/registry/${encodeURIComponent(p.id)}`;
  const raw = p.descriptions?.find((d) => d.text?.trim())?.text || p.tagline?.text || `${p.name} in the Canton Network ecosystem.`;
  const description = clip(raw, 160);
  const links = (p.links ?? []).filter((l) => typeof l.url === "string" && /^https:\/\//.test(l.url));
  const sameAs = [...new Set(links.filter((l) => SAME_AS.has(l.type ?? "")).map((l) => l.url as string))];
  const github = links.find((l) => l.type === "github")?.url;
  const website = p.website && /^https?:\/\//.test(p.website) ? p.website : undefined;
  const founders = fact(p, "Founders");

  const org: Record<string, unknown> = {
    "@type": "Organization",
    "@id": `${url}#org`,
    name: p.name,
    description: clip(raw, 500),
    ...(website ? { url: website } : {}),
    ...(p.logo && /^https:\/\//.test(p.logo) ? { logo: p.logo } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(fact(p, "Legal Name") ? { legalName: fact(p, "Legal Name") } : {}),
    ...(fact(p, "Founded") ? { foundingDate: fact(p, "Founded") } : {}),
    ...(fact(p, "Headquarters") ? { location: { "@type": "Place", name: fact(p, "Headquarters") } } : {}),
    ...(founders ? { founder: founders.split(/,\s*|\s+and\s+/).filter(Boolean).map((name) => ({ "@type": "Person", name })) } : {}),
    ...(p.categories?.length || p.roles?.length ? { knowsAbout: [...new Set([...(p.categories ?? []), ...(p.roles ?? [])])] } : {}),
  };

  const graph: Record<string, unknown>[] = [
    org,
    {
      "@type": "WebPage",
      "@id": url,
      url,
      name: `${p.name} — Canton Project Registry`,
      description,
      about: { "@id": `${url}#org` },
      isPartOf: { "@type": "WebSite", name: "Canton Signals", url: SITE },
      publisher: { "@type": "Organization", name: "Infiniti Markets LLC" },
    },
  ];
  // SoftwareApplication (Botric GEO R6) so AI engines can list Registry entries as Canton apps.
  graph.push({
    "@type": "SoftwareApplication",
    name: p.name,
    applicationCategory: p.categories?.[0] || p.roles?.[0] || "BusinessApplication",
    operatingSystem: "Canton Network",
    ...(website ? { url: website } : { url }),
    description,
    publisher: { "@id": `${url}#org` },
  });
  if (github) {
    graph.push({ "@type": "SoftwareSourceCode", name: `${p.name} source code`, codeRepository: github, author: { "@id": `${url}#org` } });
  }

  return {
    title: clip(`${p.name} — Canton Project Registry | Canton Signals`, 70),
    description,
    url,
    jsonLd: { "@context": "https://schema.org", "@graph": graph },
  };
}
