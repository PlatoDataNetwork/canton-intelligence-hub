import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/app/sip-index")({ beforeLoad: () => { throw redirect({ to: "/app/cip-index" }); } });
