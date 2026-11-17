import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/app/sip-media/$channel")({ beforeLoad: ({ params }) => { throw redirect({ to: "/app/cip-media/$channel", params: { channel: params.channel } }); } });
