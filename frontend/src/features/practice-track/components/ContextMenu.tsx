import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";

/** One row of a right-click menu. `group` is a small heading above the rows after it ("Move to") */
export type MenuItem =
  | { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean; checked?: boolean }
  | { group: string }
  | "separator";

type Open = { x: number; y: number; items: MenuItem[]; opener: HTMLElement | null };

/** Right-click menu for a card or a row, like Notion's: only the actions for that item, instead of the browser's
 *  link menu. The keyboard opens it too (the Menu key or Shift+F10 fire the same event on the focused item) */
export function useContextMenu() {
  const [menu, setMenu] = useState<Open | null>(null);
  const open = (e: MouseEvent, items: MenuItem[]) => {
    e.preventDefault();
    const opener = e.currentTarget as HTMLElement;
    // From the keyboard the event has no pointer position: open at the item's corner
    const r = opener.getBoundingClientRect();
    const fromKeys = e.clientX === 0 && e.clientY === 0;
    setMenu({ x: fromKeys ? r.left + 12 : e.clientX, y: fromKeys ? r.top + 12 : e.clientY, items, opener });
  };
  // From a button (a column heading): the menu opens under it, like Notion's column menu
  const openBelow = (e: MouseEvent, items: MenuItem[]) => {
    const opener = e.currentTarget as HTMLElement;
    const r = opener.getBoundingClientRect();
    setMenu({ x: r.left, y: r.bottom + 4, items, opener });
  };
  const close = (refocus = true) => {
    setMenu((m) => { if (refocus) m?.opener?.focus(); return null; });
  };
  return { open, openBelow, element: menu && <ContextMenu {...menu} close={close} /> };
}

function ContextMenu({ x, y, items, opener, close }: Open & { close: (refocus?: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  // Keep the whole menu on screen: flip it left or up when it would run past the edge
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPos({ left: x + width > innerWidth - 8 ? Math.max(8, x - width) : x, top: y + height > innerHeight - 8 ? Math.max(8, y - height) : y });
    // preventScroll: the menu is not in its final place yet, and a scroll here would close it at once
    el.querySelector<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
  }, [x, y]);
  useEffect(() => {
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) close(false); };
    const gone = () => close(false);
    // Close on a scroll only when what opened it really moved (a scroll that ended just before opening still
    // sends its event a frame later)
    const at = opener?.getBoundingClientRect();
    const moved = (e: Event) => {
      if (ref.current?.contains(e.target as Node)) return;
      const r = opener?.isConnected ? opener.getBoundingClientRect() : null;
      if (!at || !r || Math.abs(r.top - at.top) > 1 || Math.abs(r.left - at.left) > 1) close(false);
    };
    addEventListener("pointerdown", away, true);
    addEventListener("scroll", moved, true);
    addEventListener("resize", gone);
    addEventListener("blur", gone);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("scroll", moved, true);
      removeEventListener("resize", gone);
      removeEventListener("blur", gone);
    };
  }, [close, opener]);

  const onKey = (e: KeyboardEvent) => {
    const rows = [...(ref.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])') ?? [])];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => { e.preventDefault(); rows[(i + rows.length) % rows.length]?.focus(); };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(rows.length - 1);
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); close(); }
  };

  return (
    <div ref={ref} className="ctx-menu" role="menu" style={pos} onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}>
      {items.map((item, i) => {
        if (item === "separator") return <div key={i} className="ctx-sep" role="separator" />;
        if ("group" in item) return <div key={i} className="ctx-group" role="presentation">{item.group}</div>;
        return (
          <button key={i} type="button" role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"} tabIndex={-1}
            className={item.danger ? "ctx-item danger" : "ctx-item"} aria-disabled={item.disabled || undefined} aria-checked={item.checked}
            onClick={() => { if (item.disabled) return; close(); item.onSelect(); }}>
            {item.label}{item.checked && <span className="ctx-check" aria-hidden="true">✓</span>}
          </button>
        );
      })}
    </div>
  );
}
