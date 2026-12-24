import { ArrowDownWideNarrow } from "lucide-react";
import { SelectMenu } from "./SelectMenu";
export const SortControl = ({ value, onChange, options, label = "Sort", className }: { value: string; onChange: (value: string) => void; options: { id: string; label: string }[]; label?: string; className?: string }) => <SelectMenu className={className} alignMenuRight hideLabel icon={ArrowDownWideNarrow} label={label} value={value} onChange={onChange} options={options.map(option => ({ value: option.id, label: option.label }))} />;
