import type { ButtonHTMLAttributes } from "react";
import { LineIcon, type LineIconName } from "./LineIcon";

/** A small icon-only button with its name shown as a tooltip above on hover or keyboard focus, like Notion's
 *  card buttons. The name is also the accessible name, so it reads the same way to a screen reader */
export function IconButton({ icon, label, danger, className = "", ...rest }:
  { icon: LineIconName; label: string; danger?: boolean } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label">) {
  return (
    <button type="button" {...rest} aria-label={label} data-tip={label}
      className={`icon-btn${danger ? " danger" : ""}${className ? ` ${className}` : ""}`}>
      <LineIcon name={icon} />
    </button>
  );
}
