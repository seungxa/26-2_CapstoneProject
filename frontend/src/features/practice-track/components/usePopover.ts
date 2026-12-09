import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Placement shared by the cell editors (option list, date picker): just under the cell so the value being changed
 *  stays in view, above it when there is no room below. A click away, a scroll that moves the cell or a resize closes it; `back` returns
 *  focus to the cell's button after Esc or a pick */
export function usePopover(anchor: HTMLElement | null, onClose: () => void, minWidth: number, maxWidth = 320) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!anchor || !el) return;
    const r = anchor.getBoundingClientRect();
    const width = Math.min(Math.max(r.width, minWidth), maxWidth);
    const { height } = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, innerWidth - width - 8));
    const top = r.bottom + 4 + height > innerHeight - 8 ? Math.max(8, r.top - 4 - height) : r.bottom + 4;
    setPos({ left, top, width });
  }, [anchor, minWidth, maxWidth]);
  useEffect(() => {
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    // Close on a scroll only when the cell really moved: a scroll that finished just before opening (a list
    // getting shorter) still sends its event a frame later, and must not shut the list the user just opened
    const at = anchor?.getBoundingClientRect();
    const moved = (e: Event) => {
      if (ref.current?.contains(e.target as Node)) return;
      const r = anchor?.getBoundingClientRect();
      if (!at || !r || Math.abs(r.top - at.top) > 1 || Math.abs(r.left - at.left) > 1) onClose();
    };
    addEventListener("pointerdown", away, true);
    addEventListener("scroll", moved, true);
    addEventListener("resize", onClose);
    return () => { removeEventListener("pointerdown", away, true); removeEventListener("scroll", moved, true); removeEventListener("resize", onClose); };
  }, [onClose, anchor]);
  const back = () => requestAnimationFrame(() => (anchor?.matches("button") ? anchor : anchor?.querySelector<HTMLElement>(".cell-edit"))?.focus());
  return { ref, style: pos ?? { visibility: "hidden" as const }, placed: !!pos, back };
}
