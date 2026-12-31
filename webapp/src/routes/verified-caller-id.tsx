import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/verified-caller-id")({
  component: VerifiedCallerIdLayout,
});

function VerifiedCallerIdLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
