import { SOCIAL_SITE } from "@/lib/share-meta";
import { socialTags } from "@/lib/story-social-meta";
import { createFileRoute } from "@tanstack/react-router";
import { FeedMount } from "@/components/dashboard/FeedMount";

export const Route = createFileRoute("/_dashboard/signals/")({
  head: () => ({ meta: [{ title: "Canton Signal Feed — Canton Signals" }, { name: "description", content: "Live Canton Network and registry-company news, discovered from official sites and the web." }, ...socialTags(SOCIAL_SITE, { path: "/signals", title: "Canton Signal Feed — Canton Signals", description: "Live Canton Network and registry-company news, discovered from official sites and the web." })] }),
  ssr: false,
  component: () => <FeedMount />,
});
