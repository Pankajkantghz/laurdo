import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";

export const Feedback = ({ error, success, loading }: { error?: string | null; success?: string | null; loading?: boolean }) => <>
  {loading && <div className="inline-flex items-center gap-2 text-xs text-muted"><LoaderCircle size={14} className="animate-spin" />Sending request…</div>}
  {error && <div role="alert" className="feedback-error"><AlertCircle size={15} /><span>{error}</span></div>}
  {success && <div role="status" className="feedback-success"><CheckCircle2 size={15} /><span>{success}</span></div>}
</>;
