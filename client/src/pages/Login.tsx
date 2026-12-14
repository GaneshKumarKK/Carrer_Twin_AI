import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { Link, useLocation } from "wouter";
import Brand from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setToken } from "@/lib/auth";
import { trpc } from "@/lib/trpc";

export default function Login() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const login = trpc.auth.login.useMutation({ onSuccess: ({ token }) => { setToken(token); setLocation("/dashboard"); }, onError: error => setError(error.message) });
  const submit = (event: FormEvent) => { event.preventDefault(); setError(""); login.mutate({ email, password }); };

  return <div className="auth-page"><div className="auth-decoration auth-decoration-dark" aria-hidden="true"><div className="auth-grid" /></div><div className="auth-content"><div className="flex items-center justify-between"><Link href="/" className="block"><Brand /></Link><Link href="/register" className="text-sm font-medium text-slate-500 transition-colors hover:text-indigo-600">Create an account</Link></div><div className="mx-auto mt-20 max-w-[460px]"><Link href="/" className="back-link"><ArrowLeft size={14} /> Back to home</Link><div className="mt-9 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><LockKeyhole size={21} /></div><p className="section-kicker mt-8">Welcome back</p><h1 className="font-display mt-3 text-4xl font-semibold tracking-[-0.05em] text-slate-950">Return to your direction.</h1><p className="mt-4 text-base leading-7 text-slate-500">Your career workspace is ready when you are.</p><form onSubmit={submit} className="mt-9 space-y-5 rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[0_20px_70px_rgba(15,23,42,0.06)] sm:p-8"><label className="block"><span className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Email address</span><Input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@college.edu" autoComplete="email" required /></label><label className="block"><span className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Password</span><div className="relative"><Input type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} placeholder="Your password" autoComplete="current-password" required className="pr-11" /><button type="button" onClick={() => setShowPassword(value => !value)} className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>{error && <p className="form-error" role="alert">{error}</p>}<Button type="submit" disabled={login.isPending} className="button-primary h-auto w-full justify-center py-3.5">{login.isPending ? "Signing you in…" : "Log in to CareerTwin"}<ArrowRight size={16} /></Button><p className="pt-1 text-center text-xs leading-5 text-slate-400">Your session is protected with a signed JWT and secure password hashing.</p></form></div></div></div>;
}
