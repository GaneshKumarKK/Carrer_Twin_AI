import { Sparkles } from "lucide-react";

export default function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3" aria-label="CareerTwin AI">
      <div className="brand-mark" aria-hidden="true">
        <Sparkles size={18} strokeWidth={2.5} />
      </div>
      {!compact && (
        <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-slate-950">
          CareerTwin<span className="text-indigo-600"> AI</span>
        </span>
      )}
    </div>
  );
}
