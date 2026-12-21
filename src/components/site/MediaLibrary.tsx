import { Link, useNavigate } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { IntroVideoOverlay } from "@/components/site/IntroVideo";
import { Button } from "@/components/ui/button";
import { assetUrl } from "@/lib/responsive-image";
import { VIDEOS, videoShareUrl, type LibraryVideo } from "@/lib/video-catalog";
import { PageHeader } from "@/components/site/PageHeader";

export function MediaLibrary({ active }: { active?: LibraryVideo }) {
  const navigate = useNavigate();
  return (
    <SiteLayout>
      <main className="mx-auto w-full max-w-6xl px-5 py-12">
        <PageHeader as="header" className="page-head-inset !pt-0 mb-4" eyebrow="Canton Signals · Media" primary="Canton Signals." secondary="Watch and listen." lede="Videos and briefings from Canton Signals on the Canton Network and tokenization." />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {VIDEOS.map((v) => (
            <Button key={v.id} asChild variant="outline" className="h-auto min-w-0 flex-col items-stretch overflow-hidden rounded-lg p-0 text-left whitespace-normal">
              <Link to="/video/$videoId" params={{ videoId: v.id }}>
                <span className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-muted">
                  <img src={assetUrl(v.poster)} alt={`${v.title} video cover`} loading="lazy" className="h-full w-full object-cover" />
                </span>
                <span className="flex min-h-24 flex-col gap-2 p-4">
                  <span className="text-base font-semibold text-foreground">{v.title}</span>
                  <span className="flex items-center justify-between text-sm text-muted-foreground"><span>Canton Signals</span><span>{v.duration}</span></span>
                </span>
              </Link>
            </Button>
          ))}
        </div>
        {active && <IntroVideoOverlay open src={active.src} shareUrl={videoShareUrl(active.id)} onClose={() => { void navigate({ to: "/video" }); }} />}
      </main>
    </SiteLayout>
  );
}