import { IconButton } from "./IconButton";
import type { MenuItem } from "./ContextMenu";
import type { MouseEvent } from "react";

export type SortState<C extends string> = { col: C; dir: 1 | -1 } | null;

/** Notion-style sort button beside the search icon: pick the column, then the direction. The column headings
 *  sort too; this is the same sort, one click closer. Used on Applications, History and the question list */
export function SortButton<C extends string>({ cols, sort, onSort, openBelow }: {
  cols: Record<C, string>;
  sort: SortState<C>;
  onSort: (next: SortState<C>) => void;
  openBelow: (e: MouseEvent, items: MenuItem[]) => void;
}) {
  const items = (): MenuItem[] => [
    { group: "Sort By" },
    ...(Object.keys(cols) as C[]).map((col) => ({ label: cols[col], checked: sort?.col === col, onSelect: () => onSort({ col, dir: sort?.dir ?? 1 }) })),
    "separator",
    { label: "Ascending", checked: sort?.dir === 1, disabled: !sort, onSelect: () => sort && onSort({ ...sort, dir: 1 }) },
    { label: "Descending", checked: sort?.dir === -1, disabled: !sort, onSelect: () => sort && onSort({ ...sort, dir: -1 }) },
    ...(sort ? ["separator" as const, { label: "Clear Sort", onSelect: () => onSort(null) }] : []),
  ];
  return <IconButton icon="sort" label="Sort" className={`always${sort ? " on" : ""}`} aria-haspopup="menu" onClick={(e) => openBelow(e, items())} />;
}
