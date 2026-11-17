import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/app/sip-oracle")({ beforeLoad: () => { throw redirect({ to: "/app/cip-oracle" }); } });
