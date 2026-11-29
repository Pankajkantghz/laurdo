import { ArrowDownWideNarrow } from "lucide-react";
import { SelectMenu } from "./SelectMenu";
export const SortControl = ({ value, onChange, options, label = "Sort" }: { value: string; onChange: (value: string) => void; options: { id: string; label: string }[]; label?: string }) => <SelectMenu className="list-sort-control" hideLabel icon={ArrowDownWideNarrow} label={label} value={value} onChange={onChange} options={options.map(option => ({ value: option.id, label: option.label }))} />;
