import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/stream-probe")({
  server: {
    handlers: {
      GET: async () => {
        const encoder = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode("first\n"));
            setTimeout(() => {
              controller.enqueue(encoder.encode("second\n"));
              controller.close();
            }, 4000);
          },
        });
        return new Response(body, {
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
        });
      },
    },
  },
});
