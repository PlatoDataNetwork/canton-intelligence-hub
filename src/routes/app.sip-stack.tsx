import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/app/sip-stack")({ beforeLoad: () => { throw redirect({ to: "/app/cip-stack" }); } });
