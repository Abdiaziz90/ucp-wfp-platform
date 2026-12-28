import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/reports")({ component: ReportsLayout });

function ReportsLayout() {
  return (
    <AppShell>
      <div className="p-4 lg:p-8 max-w-[1600px] mx-auto space-y-6">
        <Outlet />
      </div>
    </AppShell>
  );
}
