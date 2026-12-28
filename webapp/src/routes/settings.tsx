import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/settings")({
  beforeLoad: ({ location }) => {
    if (location.pathname.replace(/\/+$/, "") === "/settings") {
      throw redirect({ to: "/settings/departments" });
    }
  },
  component: SettingsLayout,
});

function SettingsLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
