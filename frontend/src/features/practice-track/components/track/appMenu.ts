import type { MenuItem } from "../ContextMenu";
import { label } from "../../labels";
import { STAGES, type Application, type Stage } from "../../types";

/** The right-click menu of an application, the same on the board and in the list */
export function appMenu(app: Application, act: { open: () => void; moveTo: (stage: Stage) => void; remove: () => void }): MenuItem[] {
  return [
    { label: "Open", onSelect: act.open },
    { label: "Open in New Tab", onSelect: () => window.open(`/track/${app.id}`, "_blank", "noopener") },
    "separator",
    { group: "Move to" },
    ...STAGES.map((s) => ({ label: label("stage", s), disabled: s === app.stage, onSelect: () => act.moveTo(s) })),
    "separator",
    { label: "Delete", danger: true, onSelect: () => { if (confirm(`Delete ${app.company}? Its essays are deleted too.`)) act.remove(); } },
  ];
}
