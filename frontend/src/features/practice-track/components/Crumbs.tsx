import { Link, useLocation } from "react-router";

/** Where each Practice/Track view lives, for the path shown above a detail page */
const VIEWS: Record<string, string> = {
  "/track": "Applications", "/track/board": "Board", "/track/calendar": "Calendar", "/track/stats": "Stats",
  "/practice": "Practice", "/practice/history": "History",
};

/** A small path above a detail page's title, like Notion's: the view it was opened from (a link back), then this page.
 *  Opened from a plain link (Home, a bookmark), the path starts at `fallback` */
export function Crumbs({ fallback, current }: { fallback: string; current: string }) {
  const from = (useLocation().state as { from?: string } | null)?.from;
  const back = from && VIEWS[from] ? from : fallback;
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link to={back}>{VIEWS[back]}</Link>
      <span aria-hidden="true" className="crumbs-sep">/</span>
      <span aria-current="page" lang={/[가-힣]/.test(current) ? "ko" : undefined}>{current}</span>
    </nav>
  );
}
