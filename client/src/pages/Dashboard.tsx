import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, BriefcaseBusiness, FileSearch, GraduationCap, Lightbulb, LockKeyhole, Map, Sparkles, Target } from "lucide-react";
import { Link, useLocation } from "wouter";
import AppShell from "@/components/AppShell";
import { clearToken, getToken } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import type { StudentProfile } from "@/types/profile";
import ResumeIntelligence from "@/components/ResumeIntelligence";
import CareerIntelligence from "@/components/CareerIntelligence";

const platformFeatures = [
  { icon: FileSearch, title: "Resume Analysis", description: "Turn your experience and course projects into a clearer skills signal.", badge: "NLP Extraction", available: true, href: "/profile" },
  { icon: Map, title: "Career Matching", description: "Compare your current skills with structured, verified career requirements.", badge: "Deterministic Match", available: true, href: "/career-intelligence" },
  { icon: Target, title: "Skill Gap Analysis", description: "See what missing skills are needed for your target career direction.", badge: "Prerequisite-Aware", available: true, href: "/roadmap" },
  { icon: BookOpen, title: "Intelligent Learning Roadmap", description: "Step-by-step curriculum milestones with effort estimates and sprint scheduling.", badge: "Curated Resources", available: true, href: "/roadmap" },
  { icon: Sparkles, title: "Grounded Career AI Assistant", description: "Ask complex career and learning questions grounded strictly in verified knowledge.", badge: "FAISS RAG", available: true, href: "/assistant" },
];

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [token] = useState(getToken);
  const { data: student, isLoading, error } = trpc.students.me.useQuery({ token: token ?? "" }, { enabled: Boolean(token), retry: false });
  const logout = trpc.auth.logout.useMutation();

  useEffect(() => { if (!token || error) { clearToken(); setLocation(error ? "/login" : "/"); } }, [error, token, setLocation]);
  if (isLoading || !student) return <LoadingScreen />;

  return <AppShell student={student as StudentProfile} onLogout={() => { clearToken(); logout.mutate(); setLocation("/"); }}><div className="animate-page-in"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="section-kicker">Your workspace</p><h1 className="font-display mt-3 text-4xl font-semibold tracking-[-0.05em] text-slate-950 sm:text-5xl">Good to see you, {student.fullName.split(" ")[0]}.</h1><p className="mt-3 text-base text-slate-500">A clear view of where you are—and a space for where you’re going.</p></div><div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Profile foundation active</div></div><div className="mt-10 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]"><div className="dashboard-hero"><div className="relative z-[1] flex h-full flex-col justify-between gap-10"><div className="flex items-start justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Your profile signal</p><h2 className="font-display mt-4 max-w-lg text-3xl font-semibold leading-tight tracking-[-0.04em] text-white sm:text-4xl">The more context you bring, the more useful your twin becomes.</h2></div><div className="hidden rounded-2xl border border-white/10 bg-white/10 p-3 text-indigo-200 sm:block"><Sparkles size={22} /></div></div><div className="grid gap-3 sm:grid-cols-3"><SummaryStat icon={GraduationCap} label="Education" value={student.degree || "Add degree"} /><SummaryStat icon={BriefcaseBusiness} label="Direction" value={student.targetCareer || "Not set yet"} /><SummaryStat icon={Lightbulb} label="Skills added" value={`${student.skills.length} ${student.skills.length === 1 ? "skill" : "skills"}`} /></div></div></div><div className="profile-card"><div className="flex items-center justify-between"><div className="avatar-large">{student.fullName.split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase()}</div><a href="/profile" className="text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800">Edit profile <ArrowUpRight size={14} className="inline" /></a></div><h3 className="mt-6 text-xl font-semibold tracking-[-0.03em] text-slate-900">{student.fullName}</h3><p className="mt-1 text-sm text-slate-500">{student.department} · Year {student.currentYear}</p><div className="mt-6 border-t border-slate-100 pt-5"><p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-400">College</p><p className="mt-2 text-sm font-medium text-slate-700">{student.college}</p></div><div className="mt-5 flex items-center gap-2 text-xs text-slate-400"><LockKeyhole size={13} className="text-emerald-500" /> Profile data is private</div></div></div><ResumeIntelligence token={token ?? ""} /> <CareerIntelligence token={token ?? ""} /><section className="mt-14"><div className="flex items-end justify-between gap-4"><div><p className="section-kicker">Career intelligence platform</p><h2 className="font-display mt-3 text-3xl font-semibold tracking-[-0.045em] text-slate-950">Intelligent guidance tools</h2></div><span className="hidden text-xs font-medium text-slate-400 sm:block">Deterministic scoring & grounded learning guidance</span></div>      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {platformFeatures.map(({ icon: Icon, title, description, badge, available, href }) => {
          const CardContent = (
            <div className="future-card group h-full transition hover:border-indigo-200 hover:shadow-sm">
              <div className="flex items-center justify-between">
                <div className="feature-icon"><Icon size={18} /></div>
                <span className="coming-badge bg-emerald-50 text-emerald-700 border border-emerald-200">Active</span>
              </div>
              <h3 className="mt-6 text-base font-semibold text-slate-800 group-hover:text-indigo-600 transition-colors">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
              <div className="mt-5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" /> {badge}
                </div>
                {href && <span className="text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform">Explore →</span>}
              </div>
            </div>
          );
          return href ? <Link key={title} href={href} className="block">{CardContent}</Link> : <div key={title}>{CardContent}</div>;
        })}
      </div>
    </section>
  </div>
</AppShell>;
}

function SummaryStat({ icon: Icon, label, value }: { icon: typeof GraduationCap; label: string; value: string }) { return <div className="rounded-2xl border border-white/10 bg-white/10 p-4"><Icon size={16} className="text-indigo-200" /><p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">{label}</p><p className="mt-1 truncate text-sm font-medium text-white">{value}</p></div>; }
function LoadingScreen() { return <div className="flex min-h-screen items-center justify-center bg-[#f6f7fb]"><div className="text-center"><div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-600" /><p className="mt-4 text-sm text-slate-500">Opening your workspace…</p></div></div>; }
