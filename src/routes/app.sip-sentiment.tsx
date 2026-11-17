import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/app/sip-sentiment")({ beforeLoad: () => { throw redirect({ to: "/app/cip-sentiment" }); } });
