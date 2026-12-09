import { createFileRoute } from "@tanstack/react-router";
import { Play } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { IntroVideoOverlay } from "@/components/site/IntroVideo";
import { Button } from "@/components/ui/button";
import { assetUrl } from "@/lib/responsive-image";
import tokenizationVideo from "@/assets/canton-in-tokenization.mp4.asset.json";
import tokenizationCover from "@/assets/canton-in-tokenization-cover.jpg.asset.json";
import deepdiveVideo from "@/assets/canton-deepdive.mp4.asset.json";
import deepdiveCover from "@/assets/canton-deepdive-cover.jpg.asset.json";
import teaserCover from "@/assets/canton-teaser-cover.jpg.asset.json";
import teaserVideo from "@/assets/canton-signals-intro-1080.mp4.asset.json";
import { PageHeader } from "@/components/site/PageHeader";

const videos = [
  { id: "canton-in-tokenization", title: "Canton in Tokenization", src: tokenizationVideo.url, poster: tokenizationCover.url, duration: "5:33" },
  { id: "deepdive", title: "Canton Signals Deep Dive", src: deepdiveVideo.url, poster: deepdiveCover.url, duration: "4:16" },
  { id: "teaser", title: "Canton Signals Teaser", src: teaserVideo.url, poster: teaserCover.url, duration: "1:00" },
];
const title = "Media — Canton Signals";
const description = "Watch Canton in Tokenization and Canton Signals research videos.";

export const Route = createFileRoute("/videos")({
  validateSearch: (search: Record<string, unknown>) => ({
    video: typeof search['video'] === "string" && videos.some((v) => v.id === search['video']) ? search['video'] : "",
  }),
  head: () => ({
    meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { property: "og:url", content: "https://canton.w3ai.io/videos" }, { name: "twitter:card", content: "summary_large_image" }],
    links: [{ rel: "canonical", href: "https://canton.w3ai.io/videos" }],
  }),
  component: MediaLibrary,
});

function MediaLibrary() {
  const { video } = Route.useSearch();
  const navigate = Route.useNavigate();
  const active = videos.find((v) => v.id === video);
  return (
    <SiteLayout>
      <main className="mx-auto w-full max-w-6xl px-5 py-12">
        <PageHeader as="header" className="page-head-inset !pt-0 mb-4" eyebrow="Canton Signals · Media" primary="Media." secondary="Watch and listen." lede="Videos and briefings from Canton Signals on the Canton Network and tokenization." />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {videos.map((v) => (
            <Button key={v.id} variant="outline" className="h-auto min-w-0 flex-col items-stretch overflow-hidden rounded-lg p-0 text-left whitespace-normal" onClick={() => { void navigate({ search: { video: v.id } }); }}>
              <span className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-muted">
                {v.poster ? <img src={assetUrl(v.poster)} alt={`${v.title} video cover`} className="h-full w-full object-cover" /> : <Play className="h-12 w-12 text-primary" aria-hidden="true" />}
              </span>
              <span className="flex min-h-24 flex-col gap-2 p-4">
                <span className="text-base font-semibold text-foreground">{v.title}</span>
                <span className="flex items-center justify-between text-sm text-muted-foreground"><span>Canton Signals</span><span>{v.duration}</span></span>
              </span>
            </Button>
          ))}
        </div>
        {active && <IntroVideoOverlay open src={active.src} shareUrl={`https://canton.w3ai.io/videos?video=${active.id}`} onClose={() => { void navigate({ search: { video: "" } }); }} />}
      </main>
    </SiteLayout>
  );
}