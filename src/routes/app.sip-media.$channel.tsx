import { createFileRoute } from "@tanstack/react-router";
import Page from "@/sip/pages/Media";
import { SipFrame } from "@/sip/SipFrame";

const title = "SIP Media — Channel";
const description = "SIP-related videos from a selected channel.";
export const Route = createFileRoute("/app/sip-media/$channel")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: () => <SipFrame><Page /></SipFrame>,
});
