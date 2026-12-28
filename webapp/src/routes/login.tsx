import { createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import wfpLogo from "@/assets/wfp-logo.png";
import {
  DEMO_ACCOUNTS,
  getSession,
  homeFor,
  login,
  type Role,
} from "@/lib/auth";
import {
  ShieldCheck, User, Lock, Eye, EyeOff, Loader2, ArrowRight,
  Megaphone, ClipboardCheck, BarChart3, LogIn,
} from "lucide-react";

export const Route = createFileRoute("/login")({
  beforeLoad: () => {
    const s = getSession();
    if (s) throw redirect({ to: homeFor(s.role) });
  },
  component: LoginPage,
});

const ROLE_ICON: Record<Role, React.ReactNode> = {
  Superadmin: <ShieldCheck className="h-4 w-4" />,
  "Campaign Manager": <Megaphone className="h-4 w-4" />,
  Checker: <ClipboardCheck className="h-4 w-4" />,
  "Report User": <BarChart3 className="h-4 w-4" />,
};

function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Sign in · UCP WFP";
  }, []);

  const doLogin = async (u: string, p: string, key: string) => {
    setError(null);
    setPending(key);
    try {
      const session = await login(u, p);
      await navigate({ to: homeFor(session.role) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign in failed");
      setPending(null);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    void doLogin(username.trim(), password, "form");
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-[1.05fr_1fr] bg-[#0B1E3B]">
      {/* Brand panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 overflow-hidden bg-gradient-to-br from-[#0B1E3B] via-[#102A5C] to-[#0A3D91]">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #3B82F6 0, transparent 42%), radial-gradient(circle at 82% 72%, #60A5FA 0, transparent 46%)",
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="h-12 w-12 rounded-xl overflow-hidden bg-white grid place-items-center shadow-lg shadow-black/20">
            <img src={wfpLogo} alt="WFP" className="h-full w-full object-cover" />
          </div>
          <div className="leading-tight text-white">
            <div className="text-base font-semibold">UCP · World Food Programme</div>
            <div className="text-xs text-blue-200/80">Unified Campaign Platform · Somalia</div>
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold text-white leading-tight tracking-tight">
            One platform for every
            <br />
            beneficiary touchpoint.
          </h1>
          <p className="mt-4 text-sm text-blue-100/80 leading-relaxed">
            Orchestrate OBD voice calls, SMS, WhatsApp and email campaigns, run
            two-way surveys across Somalia, and monitor delivery in real time —
            all behind role-aware access control.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 text-blue-50">
            {[
              { icon: <Megaphone className="h-4 w-4" />, label: "Create & approve campaigns" },
              { icon: <ClipboardCheck className="h-4 w-4" />, label: "Survey management" },
              { icon: <BarChart3 className="h-4 w-4" />, label: "Live analytics & reports" },
              { icon: <ShieldCheck className="h-4 w-4" />, label: "Role-based permissions" },
            ].map((f) => (
              <div key={f.label} className="flex items-center gap-2.5 rounded-xl bg-white/5 border border-white/10 px-3.5 py-3 backdrop-blur">
                <span className="text-blue-300">{f.icon}</span>
                <span className="text-xs font-medium">{f.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-[11px] text-blue-200/60">
          © {new Date().getFullYear()} WFP Somalia · Unified Campaign Platform
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center p-6 sm:p-10 bg-background">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="h-11 w-11 rounded-xl overflow-hidden bg-primary grid place-items-center">
              <img src={wfpLogo} alt="WFP" className="h-full w-full object-cover" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold">UCP WFP</div>
              <div className="text-[11px] text-muted-foreground">Unified Campaign Platform</div>
            </div>
          </div>

          <div className="mb-7">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-brand bg-brand/10 px-3 py-1 rounded-full">
              <ShieldCheck className="h-3.5 w-3.5" /> Secure sign in
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">Welcome back</h2>
            <p className="text-sm text-slate-500 mt-1">
              Sign in to your UCP account to continue.
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Username</label>
              <div className="relative">
                <User className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. CHECKER2"
                  autoComplete="username"
                  className="w-full h-12 pl-11 pr-3.5 rounded-xl border border-border bg-surface text-sm text-slate-900 outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full h-12 pl-11 pr-11 rounded-xl border border-border bg-surface text-sm text-slate-900 outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={pending !== null}
              className="w-full h-12 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 shadow-sm shadow-brand/30 disabled:opacity-60"
            >
              {pending === "form" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              Sign in
            </button>
          </form>

          <div className="flex items-center gap-3 my-6">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Quick demo login
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {DEMO_ACCOUNTS.map((a) => (
              <button
                key={a.role}
                type="button"
                disabled={pending !== null}
                onClick={() => void doLogin(a.username, a.password, a.role)}
                className="group text-left rounded-xl border border-border bg-surface hover:border-brand hover:bg-brand/5 transition-colors px-3.5 py-3 disabled:opacity-60"
              >
                <div className="flex items-center gap-2 text-slate-800 group-hover:text-brand font-semibold text-sm">
                  <span className="text-brand">{ROLE_ICON[a.role]}</span>
                  {pending === a.role ? <Loader2 className="h-3.5 w-3.5 animate-spin ml-auto" /> : <ArrowRight className="h-3.5 w-3.5 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />}
                </div>
                <div className="mt-1 text-xs font-medium text-slate-900">{a.label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{a.blurb}</div>
              </button>
            ))}
          </div>

          <p className="mt-6 text-center text-[11px] text-slate-400">
            Demo password for every account: <span className="font-mono text-slate-500">changeme</span>
          </p>
        </div>
      </div>
    </div>
  );
}
