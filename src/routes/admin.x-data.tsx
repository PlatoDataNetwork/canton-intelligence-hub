import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { XDataTabsPage } from "@/xdata/XDataTabs";
import { xDataSearchSchema } from "@/xdata/x-data-tabs";
import { Button } from "@/components/ui/button";

// No loader: it would run before the layout has checked who is signed in.
export const Route = createFileRoute("/admin/x-data")({
  validateSearch: xDataSearchSchema,
  head: () => ({ meta: [{ title: "X Data · Canton Signals Admin" }] }),
  errorComponent: XDataError,
  component: XDataTabsPage,
});

function XDataError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return <div className="adm-gate"><h1>X Data did not load</h1><p>Your saved data is unchanged. Try again in a moment.</p>
    <Button variant="outline" onClick={() => { void router.invalidate(); reset(); }}>Try again</Button></div>;
}
