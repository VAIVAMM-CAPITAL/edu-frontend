import { CheckCircle2 } from "lucide-react";

export const PURCHASED_MODULE_MESSAGE = "This content is already in your learning access";

export function PurchasedModuleBadge({ iconOnly = false, className = "", partial = false }: { iconOnly?: boolean; className?: string; partial?: boolean }) {
  const message = partial ? "Access is unlocked for your selected submodules" : PURCHASED_MODULE_MESSAGE;
  return <span tabIndex={0} title={message} aria-label={message}
    className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 ${className}`}>
    <CheckCircle2 size={iconOnly ? 20 : 16} aria-hidden="true" />{!iconOnly && "Access unlocked"}
  </span>;
}
