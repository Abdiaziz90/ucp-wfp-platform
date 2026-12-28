import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode } from "react";
import wfpLogo from "@/assets/wfp-logo.png";
import { records } from "@/lib/telecom-data";
import { useSession, logout } from "@/lib/auth";
import { buildNav } from "@/lib/nav";
import {
  Bell, Search, ShieldCheck, LogOut, ChevronDown,
} from "lucide-react";

function initials(name: string): string {
  const parts = name.replace(/[^a-zA-Z0-9 ]/g, " ").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const nav = buildNav(session?.role);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const doLogout = () => {
    logout();
    void navigate({ to: "/login" });
  };

  return (
    <div className="min-h-screen flex bg-background">
      <aside className="hidden lg:flex w-64 flex-col border-r border-border bg-surface">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-border">
          <div className="h-9 w-9 rounded-lg overflow-hidden bg-primary grid place-items-center"><img src={wfpLogo} alt="WFP" className="h-full w-full object-cover" /></div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">UCP WFP</div>
            <div className="text-[11px] text-muted-foreground">Unified Campaign Platform</div>
          </div>
        </div>
        <nav className="p-3 flex-1 space-y-1 overflow-y-auto">
          {nav.map((n, i) => {
            if (n.children) {
              const GroupIcon = n.icon;
              const childActive = n.children.some((c) => c.to === loc.pathname);
              const expanded = openGroups[n.label] || childActive;
              return (
                <div key={i}>
                  <button
                    onClick={() => setOpenGroups((o) => ({ ...o, [n.label]: !expanded }))}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                      childActive ? "bg-accent text-foreground font-medium" : "text-foreground hover:bg-accent"
                    }`}
                  >
                    <GroupIcon className="h-4 w-4" />
                    <span className="flex-1 text-left">{n.label}</span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
                  </button>
                  {expanded && (
                    <div className="mt-1 ml-4 pl-3 border-l border-border space-y-1">
                      {n.children.map((c) => {
                        const ChildIcon = c.icon;
                        const active = loc.pathname === c.to;
                        return (
                          <Link key={`${c.to}-${c.label}`} to={c.to}
                            className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] transition-colors ${
                              active ? "bg-brand text-brand-foreground shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-accent"
                            }`}>
                            <ChildIcon className="h-3.5 w-3.5" /> {c.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
            const active = !!n.to && loc.pathname === n.to;
            const Icon = n.icon;
            const cls = `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
              active ? "bg-brand text-brand-foreground shadow-sm" : "text-foreground hover:bg-accent"
            }`;
            return <Link key={i} to={n.to!} className={cls}><Icon className="h-4 w-4" />{n.label}</Link>;
          })}
        </nav>
        <div className="p-3 border-t border-border space-y-2">
          <div className="rounded-lg bg-surface-2 px-3 py-2.5 flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-brand to-violet text-white grid place-items-center text-[11px] font-semibold shrink-0">
              {initials(session?.username ?? "U")}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{session?.username ?? "Guest"}</div>
              <div className="text-[10px] text-muted-foreground truncate">{session?.role ?? ""}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={doLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
          <div className="rounded-lg bg-surface-2 p-3 text-xs">
            <div className="flex items-center gap-2 font-medium"><ShieldCheck className="h-4 w-4 text-success" />System Operational</div>
            <div className="text-muted-foreground mt-1">All telecom interfaces healthy</div>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-surface/80 backdrop-blur sticky top-0 z-30 flex items-center px-4 lg:px-8 gap-4">
          <div className="flex-1 max-w-md relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              placeholder="Search campaigns, numbers, IDs…"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-2 border border-border text-sm outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success/10 text-success font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> Live · {records.length} records
            </span>
          </div>
          <button className="h-9 w-9 grid place-items-center rounded-lg hover:bg-accent"><Bell className="h-4 w-4" /></button>
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block text-right leading-tight">
              <div className="text-sm font-semibold text-slate-900">Hi {session?.username ?? "Guest"}</div>
              <div className="text-[10px] text-muted-foreground">{session?.role ?? ""}</div>
            </div>
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-brand to-violet text-white grid place-items-center text-xs font-semibold">
              {initials(session?.username ?? "U")}
            </div>
            <button
              type="button"
              onClick={doLogout}
              title="Logout"
              aria-label="Logout"
              className="h-9 w-9 grid place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
