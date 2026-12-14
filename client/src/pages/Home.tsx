import { ArrowRight, BookOpenCheck, Compass, FileText, LockKeyhole, Sparkles, Target, UserRoundCheck } from "lucide-react";
import { Link } from "wouter";
import Brand from "@/components/Brand";

const features = [
  { icon: UserRoundCheck, title: "A profile that feels like you", body: "Keep your education, interests, skills, and direction in one thoughtful student profile." },
  { icon: Compass, title: "A clearer starting point", body: "Use a focused workspace to reflect on where you are now and what you want to explore next." },
  { icon: BookOpenCheck, title: "Built to grow with you", body: "Your Phase 1 foundation is designed for future resume intelligence, matching, and learning tools." },
];

const comingSoon = ["Resume analysis", "Career matching", "Skill gap analysis", "Personalized roadmaps"];

export default function Home() {
  return (
    <div className="min-h-screen overflow-hidden bg-[#fbfaf8] text-slate-950">
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-6 lg:px-8">
        <Link href="/" className="block"><Brand /></Link>
        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex"><a href="#how-it-works" className="transition-colors hover:text-indigo-600">How it works</a><a href="#roadmap" className="transition-colors hover:text-indigo-600">Product roadmap</a></nav>
        <div className="flex items-center gap-3"><Link href="/login" className="hidden px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-600 sm:block">Log in</Link><Link href="/register" className="button-primary px-4 py-2.5 text-sm">Get started <ArrowRight size={15} /></Link></div>
      </header>

      <main>
        <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 pb-24 pt-14 lg:grid-cols-[1.02fr_0.98fr] lg:px-8 lg:pb-32 lg:pt-24">
          <div className="hero-glow" aria-hidden="true" />
          <div className="relative z-[1] max-w-2xl">
            <div className="eyebrow"><span className="eyebrow-dot" /> Phase 1 · Your career foundation</div>
            <h1 className="font-display mt-6 max-w-[700px] text-5xl font-semibold leading-[0.99] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-[76px]">Build a career path that <span className="text-indigo-600">keeps up with you.</span></h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">CareerTwin AI is a calm, personalized starting point for students who want to understand their strengths, define a direction, and keep moving forward.</p>
            <div className="mt-9 flex flex-col items-start gap-4 sm:flex-row sm:items-center"><Link href="/register" className="button-primary px-5 py-3.5">Create your student profile <ArrowRight size={17} /></Link><a href="#how-it-works" className="button-quiet">See how it works <ArrowRight size={15} /></a></div>
            <div className="mt-10 flex items-center gap-4 text-sm text-slate-500"><div className="flex -space-x-2" aria-hidden="true"><span className="mini-avatar bg-indigo-100 text-indigo-700">A</span><span className="mini-avatar bg-amber-100 text-amber-700">M</span><span className="mini-avatar bg-emerald-100 text-emerald-700">R</span></div><span>A thoughtful workspace for your next step.</span></div>
          </div>
          <div className="relative z-[1] lg:pl-8">
            <div className="orbit-card">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300">Your career twin</span><span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-indigo-100">Phase 1 active</span></div>
              <div className="mt-12"><div className="flex items-end justify-between"><div><p className="text-sm text-slate-400">A place to begin</p><p className="mt-2 font-display text-3xl font-semibold tracking-[-0.04em] text-white">Know your signal.</p></div><div className="rounded-2xl border border-indigo-300/20 bg-indigo-400/10 p-3 text-indigo-200"><Sparkles size={24} /></div></div><div className="mt-9 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[42%] rounded-full bg-gradient-to-r from-indigo-300 to-violet-300" /></div><div className="mt-3 flex justify-between text-xs text-slate-400"><span>Profile foundation</span><span>In progress</span></div></div>
              <div className="mt-12 grid grid-cols-2 gap-3"><div className="glass-stat"><Target size={16} className="text-indigo-300" /><p className="mt-3 text-sm font-semibold text-white">Your direction</p><p className="mt-1 text-xs leading-5 text-slate-400">A target worth exploring</p></div><div className="glass-stat"><FileText size={16} className="text-indigo-300" /><p className="mt-3 text-sm font-semibold text-white">Your story</p><p className="mt-1 text-xs leading-5 text-slate-400">A profile that evolves</p></div></div>
            </div>
            <div className="floating-note"><div className="rounded-xl bg-emerald-100 p-2 text-emerald-700"><LockKeyhole size={15} /></div><div><p className="text-xs font-semibold text-slate-800">Private by design</p><p className="mt-0.5 text-[11px] text-slate-500">Your data stays yours.</p></div></div>
          </div>
        </section>

        <section id="how-it-works" className="border-y border-slate-200/80 bg-white px-6 py-20 lg:px-8 lg:py-24"><div className="mx-auto max-w-7xl"><div className="max-w-2xl"><p className="section-kicker">Start with what is real</p><h2 className="font-display mt-4 text-4xl font-semibold tracking-[-0.045em] text-slate-950 sm:text-5xl">A stronger first step beats a louder promise.</h2><p className="mt-5 text-base leading-7 text-slate-600">Career decisions get easier when your context is in one place. Phase 1 gives you the profile and workspace to make that possible—without pretending the AI layer is already here.</p></div><div className="mt-14 grid gap-5 md:grid-cols-3">{features.map(({ icon: Icon, title, body }, index) => <div key={title} className="feature-card"><div className="flex items-center justify-between"><div className="feature-icon"><Icon size={19} /></div><span className="text-xs font-semibold text-slate-300">0{index + 1}</span></div><h3 className="mt-7 text-lg font-semibold tracking-[-0.02em] text-slate-900">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-500">{body}</p></div>)}</div></div></section>

        <section id="roadmap" className="bg-[#f1f3ff] px-6 py-20 lg:px-8 lg:py-24"><div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center"><div><p className="section-kicker text-indigo-600">Designed for the long view</p><h2 className="font-display mt-4 text-4xl font-semibold tracking-[-0.045em] text-slate-950 sm:text-5xl">Today’s profile. Tomorrow’s intelligence.</h2><p className="mt-5 max-w-lg text-base leading-7 text-slate-600">The product roadmap is intentionally staged. You can use the foundation today while the deeper intelligence layer is built and evaluated responsibly.</p><Link href="/register" className="button-primary mt-8 inline-flex px-5 py-3.5">Set up your profile <ArrowRight size={16} /></Link></div><div className="rounded-[28px] border border-indigo-100 bg-white p-6 shadow-[0_20px_60px_rgba(55,48,163,0.08)] sm:p-8"><div className="flex items-center justify-between border-b border-slate-100 pb-5"><div><p className="text-sm font-semibold text-slate-900">What’s coming next</p><p className="mt-1 text-xs text-slate-400">Planned, not yet available</p></div><Sparkles size={20} className="text-indigo-500" /></div><div className="mt-2">{comingSoon.map((item, index) => <div key={item} className="roadmap-row"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-600">{index + 1}</span><span className="text-sm font-medium text-slate-700">{item}</span><span className="ml-auto rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Coming soon</span></div>)}</div></div></div></section>
      </main>
      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-8 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between lg:px-8"><Brand /><span>CareerTwin AI · Phase 1 foundation</span></footer>
    </div>
  );
}
