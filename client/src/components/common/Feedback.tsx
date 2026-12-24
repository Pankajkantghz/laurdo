import { useLanguage } from "../../lib/language";
import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";

export const Feedback = ({ error, success, loading }: { error?: string | null; success?: string | null; loading?: boolean }) => {
  const { t } = useLanguage();
  return <>
  {loading && <div className="inline-flex items-center gap-2 text-xs text-muted"><LoaderCircle size={14} className="animate-[spin_.8s_linear_infinite] motion-reduce:animate-none" />{t("Sending request…")}</div>}
  {error && <div role="alert" className="my-3 flex items-start gap-2 rounded-xl border border-transparent p-3.5 text-xs leading-relaxed [html[data-theme=dark]_&]:border-[#6b303e] [html[data-theme=dark]_&]:bg-[#3b2229] [html[data-theme=dark]_&]:text-[#ffc3cd]"><AlertCircle size={15} className="mt-0.5 shrink-0" /><span>{error}</span></div>}
  {success && <div role="status" className="my-3 flex items-start gap-2 rounded-xl border border-transparent p-3.5 text-xs leading-relaxed [html[data-theme=dark]_&]:border-[#375b4c] [html[data-theme=dark]_&]:bg-[#20372e] [html[data-theme=dark]_&]:text-[#ade6c7]"><CheckCircle2 size={15} className="mt-0.5 shrink-0" /><span>{success}</span></div>}
</>;
};
