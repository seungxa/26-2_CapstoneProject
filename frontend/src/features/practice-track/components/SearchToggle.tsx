import { useState } from "react";
import { IconButton } from "./IconButton";

/** Notion-style search: a small magnifier icon that opens a short field in place. Esc, or leaving it empty,
 *  folds it back. Used beside "New Application" and above the question list */
export function SearchToggle({ value, onChange, label }: { value: string; onChange: (q: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  if (!open && !value) return <IconButton icon="search" label="Search" className="always" onClick={() => setOpen(true)} />;
  return (
    <input type="search" className="search-toggle" aria-label={label} placeholder={label} value={value} autoFocus
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Escape") { onChange(""); setOpen(false); } }}
      onBlur={() => { if (!value) setOpen(false); }} />
  );
}
