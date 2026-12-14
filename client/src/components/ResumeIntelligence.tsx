import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, FileText, Loader2, Plus, RefreshCw, ScanText, Trash2, UploadCloud, X } from "lucide-react";
import { resumeApi, ResumeAnalysis, ResumeRecord, StudentSkill } from "@/lib/resumeApi";

const MAX_BYTES = 5 * 1024 * 1024;
const categoryOrder = ["Programming Languages", "Frameworks", "Databases", "AI/ML", "Cloud", "Tools", "Skill"];

export default function ResumeIntelligence({ token }: { token: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [resume, setResume] = useState<ResumeRecord | null>(null);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [skills, setSkills] = useState<StudentSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [newSkill, setNewSkill] = useState("");
  const [editing, setEditing] = useState(false);
  const [draftSkills, setDraftSkills] = useState<StudentSkill[]>([]);

  const load = async () => {
    setLoading(true); setError("");
    try {
      const [analysisResponse, skillResponse] = await Promise.all([resumeApi.getAnalysis(token), resumeApi.getSkills(token)]);
      setResume(analysisResponse.resume); setAnalysis(analysisResponse.analysis); setSkills(skillResponse.skills); setDraftSkills(skillResponse.skills);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Resume intelligence could not be loaded.";
      if (message === "No resume has been uploaded yet.") { setResume(null); setAnalysis(null); } else setError(message);
      try { const skillResponse = await resumeApi.getSkills(token); setSkills(skillResponse.skills); setDraftSkills(skillResponse.skills); } catch { /* handled by parent auth */ }
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [token]);

  const handleUpload = async (file?: File) => {
    if (!file) return;
    setError(""); setMessage("");
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) { setError("Only PDF resumes are accepted."); return; }
    if (file.size > MAX_BYTES) { setError("Resume files must be 5 MB or smaller."); return; }
    setBusy(true);
    try { const response = await resumeApi.upload(token, file); setResume(response.resume); setAnalysis(response.analysis); const skillResponse = await resumeApi.getSkills(token); setSkills(skillResponse.skills); setDraftSkills(skillResponse.skills); setMessage("Resume processed successfully. Review the detected skills below."); }
    catch (err) { setError(err instanceof Error ? err.message : "Resume upload failed. Please try again."); }
    finally { setBusy(false); if (inputRef.current) inputRef.current.value = ""; }
  };
  const removeSkill = (name: string) => setDraftSkills(current => current.filter(skill => skill.skillName !== name));
  const addSkill = () => { const value = newSkill.trim(); if (!value || draftSkills.some(skill => skill.skillName.toLowerCase() === value.toLowerCase())) return; setDraftSkills(current => [...current, { id: -Date.now(), studentId: 0, skillName: value, skillCategory: "Skill", source: "student", confidence: null, createdAt: new Date().toISOString() }]); setNewSkill(""); };
  const saveSkills = async () => { setBusy(true); setError(""); setMessage(""); try { const result = await resumeApi.saveSkills(token, draftSkills.map(skill => ({ skillName: skill.skillName, skillCategory: skill.skillCategory, source: skill.source }))); setSkills(result.skills); setDraftSkills(result.skills); setMessage("Skills saved to your profile."); setEditing(false); } catch (err) { setError(err instanceof Error ? err.message : "Skills could not be saved."); } finally { setBusy(false); } };
  const grouped = useMemo(() => { const groups = new Map<string, StudentSkill[]>(); for (const skill of (editing ? draftSkills : skills)) groups.set(skill.skillCategory, [...(groups.get(skill.skillCategory) ?? []), skill]); return Array.from(groups.entries()).sort((a, b) => categoryOrder.indexOf(a[0]) - categoryOrder.indexOf(b[0])); }, [draftSkills, editing, skills]);

  return <section className="mt-14" aria-labelledby="resume-intelligence-title"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="section-kicker">Resume intelligence</p><h2 id="resume-intelligence-title" className="font-display mt-3 text-3xl font-semibold tracking-[-0.045em] text-slate-950">Turn your resume into a clearer signal.</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">Upload a text-readable PDF. Phase 2 extracts text and matches skills against a maintained taxonomy—without inventing experience.</p></div>{resume && <button onClick={() => inputRef.current?.click()} disabled={busy} className="button-primary px-4 py-3"><UploadCloud size={16} /> Replace resume</button>}</div><input ref={inputRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={event => void handleUpload(event.target.files?.[0])} />{loading ? <div className="resume-empty mt-7"><Loader2 size={18} className="animate-spin text-indigo-500" /><span>Checking your resume workspace…</span></div> : !resume ? <div className="resume-empty mt-7"><div className="resume-empty-icon"><UploadCloud size={22} /></div><div className="max-w-md"><h3 className="text-base font-semibold text-slate-800">No resume uploaded yet</h3><p className="mt-1 text-sm leading-6 text-slate-500">Start with a PDF under 5 MB. Scanned image-only PDFs need OCR in a later extension.</p></div><button onClick={() => inputRef.current?.click()} disabled={busy} className="button-primary px-4 py-3"><UploadCloud size={16} /> Upload PDF</button></div> : <div className="mt-7 grid gap-5 lg:grid-cols-[0.72fr_1.28fr]"><div className="resume-status-card"><div className="flex items-start justify-between"><div className="resume-file-icon"><FileText size={20} /></div><StatusBadge status={resume.processingStatus} /></div><h3 className="mt-5 truncate text-base font-semibold text-slate-800">{resume.originalFilename}</h3><p className="mt-1 text-xs text-slate-400">{formatBytes(resume.fileSize)} · Updated {new Date(resume.updatedAt).toLocaleDateString()}</p>{resume.processingError && <div className="mt-5 flex gap-2 rounded-xl bg-rose-50 p-3 text-xs leading-5 text-rose-700"><AlertCircle size={15} className="mt-0.5 shrink-0" />{resume.processingError}</div>}{resume.processingStatus === "processed" && <div className="mt-6 grid grid-cols-2 gap-3"><MiniStat label="Skills found" value={String(skills.filter(skill => skill.source === "resume").length)} /><MiniStat label="Text status" value="Extracted" /></div>}<button onClick={async () => { setBusy(true); try { await resumeApi.deleteResume(token); setResume(null); setAnalysis(null); setSkills([]); setDraftSkills([]); setMessage("Resume removed from your workspace."); } catch (err) { setError(err instanceof Error ? err.message : "Resume could not be removed."); } finally { setBusy(false); } }} disabled={busy} className="mt-7 flex items-center gap-2 text-xs font-semibold text-slate-400 transition-colors hover:text-rose-600"><Trash2 size={14} /> Remove resume</button></div><div className="resume-analysis-card">{resume.processingStatus === "processed" && analysis ? <><div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5"><div><div className="flex items-center gap-2"><ScanText size={18} className="text-indigo-500" /><h3 className="text-base font-semibold text-slate-800">Extracted skills</h3></div><p className="mt-1 text-xs text-slate-400">Detected from resume · Review before saving changes</p></div>{editing ? <button onClick={() => { setEditing(false); setDraftSkills(skills); }} className="button-quiet">Cancel</button> : <button onClick={() => setEditing(true)} className="button-quiet">Edit skills</button>}</div>{grouped.length ? <div className="mt-5 space-y-5">{grouped.map(([category, categorySkills]) => <div key={category}><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">{category}</p><div className="mt-2 flex flex-wrap gap-2">{categorySkills.map((skill: StudentSkill) => <span key={`${skill.skillName}-${skill.id}`} className={`skill-chip ${skill.source === "student" ? "skill-chip-student" : ""}`}>{skill.skillName}{skill.source === "student" && <span className="skill-source">Added by you</span>}{editing && <button onClick={() => removeSkill(skill.skillName)} aria-label={`Remove ${skill.skillName}`}><X size={13} /></button>}</span>)}</div></div>)}</div> : <p className="mt-6 text-sm text-slate-500">No taxonomy matches were detected. You can add skills manually below.</p>}{editing && <div className="mt-7 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row"><input value={newSkill} onChange={event => setNewSkill(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addSkill(); } }} className="field-input" placeholder="Add a missing skill" /><button type="button" onClick={addSkill} className="button-secondary px-4 py-3"><Plus size={16} /> Add skill</button><button type="button" onClick={() => void saveSkills()} disabled={busy} className="button-primary px-4 py-3"><Check size={16} /> Save changes</button></div>}</> : <div className="flex min-h-[220px] flex-col items-center justify-center text-center"><Loader2 size={19} className="animate-spin text-indigo-500" /><p className="mt-3 text-sm text-slate-500">{resume.processingStatus === "failed" ? "Processing failed. Replace the file and try again." : "Processing your resume…"}</p><button onClick={() => void load()} className="button-quiet mt-4"><RefreshCw size={14} /> Refresh status</button></div>}</div></div>}{(error || message) && <div className={`mt-4 flex items-center gap-2 text-sm ${error ? "text-rose-600" : "text-emerald-600"}`}>{error ? <AlertCircle size={15} /> : <Check size={15} />}{error || message}</div>}</section>;
}

function StatusBadge({ status }: { status: ResumeRecord["processingStatus"] }) { const copy = { uploaded: "Uploaded", processing: "Processing", processed: "Processed", failed: "Needs attention" }[status]; return <span className={`status-badge status-${status}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{copy}</span>; }
function MiniStat({ label, value }: { label: string; value: string }) { return <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</p><p className="mt-1 text-sm font-semibold text-slate-700">{value}</p></div>; }
function formatBytes(bytes: number) { return `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
