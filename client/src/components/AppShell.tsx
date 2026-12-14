import { BookOpen, Bot, LayoutDashboard, LogOut, Map, Search, Target, UserRound } from "lucide-react";
import { Link, useLocation } from "wouter";
import Brand from "@/components/Brand";
import type { StudentProfile } from "@/types/profile";

export default function AppShell({
  children,
  student,
  onLogout,
}: {
  children: React.ReactNode;
  student: StudentProfile;
  onLogout: () => void;
}) {
  const [location] = useLocation();
  const initials = student.fullName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const navSections = [
    {
      title: "WORKSPACE",
      items: [
        { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
        { href: "/careers", label: "Career Explorer", icon: BookOpen },
        { href: "/career-intelligence", label: "Career Intelligence", icon: Target },
      ],
    },
    {
      title: "AI TOOLS",
      items: [
        { href: "/semantic-search", label: "Semantic Search", icon: Search },
        { href: "/assistant", label: "AI Assistant", icon: Bot },
      ],
    },
    {
      title: "LEARNING",
      items: [{ href: "/roadmap", label: "Learning Roadmap", icon: Map }],
    },
    {
      title: "ACCOUNT",
      items: [{ href: "/profile", label: "My Profile", icon: UserRound }],
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-950">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[256px] border-r border-slate-200/90 bg-white/95 px-5 py-6 backdrop-blur-xl lg:flex lg:flex-col">
        <Link href="/dashboard" className="mb-8 block">
          <Brand />
        </Link>

        {/* Grouped Navigation */}
        <div className="flex-1 space-y-6 overflow-y-auto pr-1">
          {navSections.map((section) => (
            <div key={section.title}>
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                {section.title}
              </p>
              <nav className="space-y-1" aria-label={section.title}>
                {section.items.map(({ href, label, icon: Icon }) => {
                  const active =
                    location === href ||
                    (href !== "/dashboard" && location.startsWith(href));
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all duration-150 ${
                        active
                          ? "bg-indigo-50/90 text-indigo-700 shadow-2xs font-bold"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Icon
                        size={17}
                        className={`transition-colors ${
                          active
                            ? "text-indigo-600"
                            : "text-slate-400 group-hover:text-slate-600"
                        }`}
                      />
                      <span className="flex-1">{label}</span>
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        {/* Professional Platform Intelligence Footer Card */}
        <div className="mt-auto rounded-2xl border border-slate-800 bg-slate-950 p-4 text-white shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-300">
              Intelligent Guidance
            </p>
          </div>
          <p className="mt-2 text-xs font-medium leading-5 text-slate-200">
            Personalized roadmaps, sprint study plans & grounded AI study coach are active.
          </p>
          <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[10px] text-slate-400">
            <span>53 canonical skills</span>
            <span className="text-emerald-400 font-semibold">100% Grounded</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="lg:pl-[256px]">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/85 px-5 py-3.5 backdrop-blur-xl sm:px-8 lg:px-10">
          <div className="flex items-center justify-between">
            <div className="lg:hidden">
              <Brand compact />
            </div>
            <div className="hidden lg:block">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                CareerTwin Workspace
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-bold text-slate-800">
                  {student.fullName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {student.targetCareer
                    ? student.targetCareer.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
                    : "Career Explorer"}
                </p>
              </div>
              <div className="avatar-chip font-bold shadow-2xs">
                {initials || "CT"}
              </div>
              <button
                onClick={onLogout}
                className="icon-button"
                aria-label="Log out"
                title="Log out"
              >
                <LogOut size={16} />
              </button>
            </div>
          </div>

          {/* Horizontal Mobile Navigation */}
          <nav
            className="mt-3 flex gap-1.5 overflow-x-auto pb-1 scrollbar-none lg:hidden"
            aria-label="Mobile navigation"
          >
            {navSections.flatMap((s) => s.items).map(({ href, label }) => {
              const active =
                location === href ||
                (href !== "/dashboard" && location.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-indigo-600 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
        </header>

        <main className="mx-auto max-w-[1440px] px-5 py-6 sm:px-8 lg:px-10 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
