import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/app/sip-media/")({ beforeLoad: () => { throw redirect({ to: "/app/cip-media" }); } });
