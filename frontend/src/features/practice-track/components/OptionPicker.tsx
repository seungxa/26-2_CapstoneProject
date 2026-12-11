import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { usePopover } from "./usePopover";

export type PickOption<V extends string> = { value: V; text: string; node: ReactNode };

/** Notion's select-cell editor: it opens just under the cell (the cell stays visible), with a search box on top and the
 *  options shown the way the cell shows them (chips stay chips). Arrows move, Enter picks, Esc or a click away closes */
export function OptionPicker<V extends string>({ anchor, label, options, value, onPick, onClose }: {
  anchor: HTMLElement | null; label: string; options: PickOption<V>[]; value: V;
  onPick: (v: V) => void; onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const shown = options.filter((o) => o.text.toLowerCase().includes(q.trim().toLowerCase()));
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === value)));
  const { ref, style, placed, back } = usePopover(anchor, onClose, 240);
  // Focus once placed (a hidden box can't take focus)
  useEffect(() => { if (placed) ref.current?.querySelector("input")?.focus(); }, [placed, ref]);

  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation(); // keys typed here never reach the row or card around it (Enter would open it)
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = shown.length;
      if (n) setActive((i) => (Math.min(i, n - 1) + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const o = shown[Math.min(active, shown.length - 1)];
      if (o) { onPick(o.value); back(); }
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault(); e.stopPropagation(); onClose(); back();
    }
  };

  const at = Math.min(active, shown.length - 1);
  return (
    <div ref={ref} className="opt-picker" style={style} onKeyDown={onKey}
      onClick={(e) => e.stopPropagation()} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <input className="opt-search" placeholder="Search options" aria-label={`Search ${label}`} value={q}
        role="combobox" aria-expanded="true" aria-controls="opt-list" aria-activedescendant={shown[at] ? `opt-${shown[at].value}` : undefined}
        onChange={(e) => { setQ(e.target.value); setActive(0); }} />
      <div className="ctx-group">Select an option</div>
      <div id="opt-list" role="listbox" aria-label={label}>
        {shown.map((o, i) => (
          <div key={o.value} id={`opt-${o.value}`} role="option" aria-selected={o.value === value}
            className={`opt-item${i === at ? " active" : ""}`} onPointerEnter={() => setActive(i)}
            onClick={() => onPick(o.value)}>
            {o.node}{o.value === value && <span className="ctx-check" aria-hidden="true">✓</span>}
          </div>
        ))}
        {!shown.length && <div className="opt-empty">No options</div>}
      </div>
    </div>
  );
}
