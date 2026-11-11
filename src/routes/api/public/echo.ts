import { createFileRoute } from "@tanstack/react-router";

/* Temporary dev probe: does a streamed response reach the client incrementally? */
export const Route = createFileRoute("/api/public/echo")({
  server: {
    handlers: {
      GET: () => {
        const enc = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            for (let i = 0; i < 5; i++) {
              controller.enqueue(enc.encode(`line ${i}\n`));
              await new Promise((r) => setTimeout(r, 1000));
            }
            controller.close();
          },
        });
        return new Response(stream, { headers: { "Content-Type": "text/plain" } });
      },
    },
  },
});
