import { useEffect, useRef, useState } from "react";
import { WebResults } from "@/components/dashboard/ResearchWebResults";
import { webQuestion } from "./web-question";

/** The You.com panel beside a post: the same panel, search route and cache as the research reader.
    Each search is paid, so it waits until the panel is close to view (on phones it sits below the story). */
export function BlogWebResults({ title }: { title: string }) {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        seen.disconnect();
      },
      { rootMargin: "400px" },
    );
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  return (
    <aside ref={ref} className="bl-web" data-no-print="" aria-label="Related web results from You.com">
      {near && (
        <WebResults
          question={webQuestion(title)}
          title="Web results from You.com"
          hideClose
          delayMs={400}
          emptyText="No related results were found for this story."
        />
      )}
    </aside>
  );
}
