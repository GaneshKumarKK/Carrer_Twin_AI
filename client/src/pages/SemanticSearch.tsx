import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, BookOpen, Clock3, Loader2, Search, ShieldCheck } from "lucide-react";
import { useLocation } from "wouter";
import AppShell from "@/components/AppShell";
import { clearToken, getToken } from "@/lib/auth";
import { trpc } from "@/lib/trpc";
import type { StudentProfile } from "@/types/profile";

type SearchResult = { career_id: string; career_name: string; category: string; document_type: string; source: string; section?: string; chunk_id: string; score: number; text: string };
type SearchResponse = { query: string; results: SearchResult[]; manifest?: { embedding_model?: string; dimension?: number; index_type?: string; similarity?: string } };

export default function SemanticSearch() {
  const [, setLocation] = useLocation();
  const [token] = useState(getToken);
  const { data: student, isLoading, error: studentError } = trpc.students.me.useQuery({ token: token ?? "" }, { enabled: Boolean(token), retry: false });
  const [query, setQuery] = useState("What skills do I need for generative AI and RAG?");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (!token || studentError) { clearToken(); setLocation(studentError ? "/login" : "/"); } }, [studentError, token, setLocation]);
  async function submit(event: FormEvent) { event.preventDefault(); if (!token) return; setLoading(true); setError(""); try { const result = await fetch("/api/search/careers", { method: "POST", headers: { "content-type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ query, top_k: 5 }) }); const body = await result.json(); if (!result.ok) throw new Error(body.error ?? "Semantic search could not be completed."); setResponse(body); } catch (err) { setError(err instanceof Error ? err.message : "Semantic search could not be completed."); } finally { setLoading(false); } }
  if (isLoading || !student) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="animate-spin text-indigo-500" /></div>;
  return <AppShell student={student as StudentProfile} onLogout={() => { clearToken(); setLocation("/"); }}><div className="animate-page-in"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="section-kicker">Development testing surface</p><h1 className="font-display mt-3 text-4xl font-semibold tracking-[-0.05em] text-slate-950 sm:text-5xl">Semantic search, not recommendations.</h1><p className="mt-3 max-w-2xl text-base leading-7 text-slate-500">Searches the Career Knowledge Base and returns ranked evidence chunks. No generated answer, fit score, or career recommendation is produced.</p></div><div className="knowledge-count"><ShieldCheck size={16} />Evidence only</div></div><form onSubmit={submit} className="search-form mt-9"><Search size={18} className="text-indigo-500" /><input value={query} onChange={event => setQuery(event.target.value)} maxLength={500} placeholder="Search career knowledge…" aria-label="Semantic search query" /><button type="submit" disabled={loading || !query.trim()}>{loading ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />} Search</button></form>{error && <div className="knowledge-error mt-5"><ShieldCheck size={18} />{error}</div>}{response && <div className="mt-7"><div className="search-summary"><span><BookOpen size={15} />{response.results.length} evidence chunks</span><span><Clock3 size={15} />{response.manifest?.embedding_model ?? "Configured embedding model"}</span><span>{response.manifest?.index_type ?? "FAISS"}</span></div><div className="mt-4 space-y-3">{response.results.map((result, index) => <article key={`${result.chunk_id}-${index}`} className="search-result"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><span className="rank-badge">{index + 1}</span><div><h2 className="font-semibold text-slate-900">{result.career_name}</h2><p className="text-xs text-slate-400">{result.category}{result.section ? ` · ${result.section}` : ""}</p></div></div><span className="score-badge">Similarity {result.score.toFixed(3)}</span></div><p className="mt-4 text-sm leading-7 text-slate-600">{result.text}</p><p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">{result.document_type} · {result.chunk_id}</p></article>)}</div></div>}</div></AppShell>;
}
