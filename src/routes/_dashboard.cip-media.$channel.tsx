import { createFileRoute } from "@tanstack/react-router";
import Page from "@/sip/pages/Media";
import { SipFrame } from "@/sip/SipFrame";
import { channelHead } from "@/sip/media-tabs";

const fallback = { title: "CIP Media — Channel", description: "CIP-related videos from a selected channel." };
export const Route = createFileRoute("/_dashboard/cip-media/$channel")({
  // Each channel has its own title and description, and one canonical for every spelling of its address.
  head: ({ params }) => {
    const own = channelHead(params.channel, "https://canton.w3ai.io");
    const { title, description } = own ?? fallback;
    return {
      meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, ...(own ? [{ property: "og:url", content: own.canonical }] : [{ name: "robots", content: "noindex" }]), { name: "twitter:card", content: "summary_large_image" }],
      ...(own ? { links: [{ rel: "canonical", href: own.canonical }] } : {}),
    };
  },
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
