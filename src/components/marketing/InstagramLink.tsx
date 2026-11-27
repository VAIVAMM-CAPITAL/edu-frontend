import { Instagram } from "lucide-react";
import { INSTAGRAM_URL } from "@/config/company";

export function InstagramLink() {
  return (
    <a
      href={INSTAGRAM_URL}
      aria-label="Visit Phantom King on Instagram"
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:text-[var(--gold-bright)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold-bright)]"
    >
      <Instagram className="h-5 w-5" aria-hidden="true" />
    </a>
  );
}
