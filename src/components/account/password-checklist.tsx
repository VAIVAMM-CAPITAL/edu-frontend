import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import { PASSWORD_CHECKS, PASSWORD_HISTORY_DEPTH } from "@/features/account/password-rules";

/** Live password requirements under a "new password" field. */
export function PasswordChecklist({ value }: { value: string }) {
    return (<ul className="grid gap-1 text-xs sm:grid-cols-2" aria-label="Password requirements">
      {PASSWORD_CHECKS.map((check) => {
            const ok = check.test(value);
            return (<li key={check.label} className={cn("flex items-center gap-1.5", ok ? "text-[var(--ls-ok)]" : "text-[var(--ls-ink-quiet)]")}>
            {ok ? <Check className="h-3.5 w-3.5" aria-hidden="true"/> : <Circle className="h-3 w-3" aria-hidden="true"/>}
            <span>{check.label}</span>
            <span className="sr-only">{ok ? "(met)" : "(not met)"}</span>
          </li>);
        })}
      <li className="flex items-center gap-1.5 text-[var(--ls-ink-quiet)] sm:col-span-2">
        <Circle className="h-3 w-3" aria-hidden="true"/>
        <span>Not one of your last {PASSWORD_HISTORY_DEPTH} passwords</span>
      </li>
    </ul>);
}
