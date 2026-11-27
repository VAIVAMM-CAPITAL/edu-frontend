"use client";
import { X_URL } from "@/config/company";
import { InstagramLink } from "./InstagramLink";
import { useCommunityAccess } from "@/features/plans/plans.api";
import { useAuthStore } from "@/lib/store/auth-store";

export function SocialLinks() {
  const user = useAuthStore(state => state.user);
  const community = useCommunityAccess();
  const label = user && community.data?.eligible === false
    ? "Telegram requires King's Circle or Elite Circle"
    : user && community.data?.eligible && community.data.url
      ? community.data.level === "VIP" ? "Open VIP Telegram community" : "Open Telegram community"
      : "Telegram — link coming soon";
  const canOpen = !!user && community.data?.eligible === true && !!community.data.url && !community.isError && !community.isFetching;
  return (
    <div className="flex items-center gap-1">
      <InstagramLink />
      <a
        href={X_URL}
        aria-label="Visit Phantom King on X"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:text-[var(--gold-bright)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold-bright)]"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.64 7.584H.47l8.6-9.835L0 1.154h7.594l5.243 6.932 6.064-6.933ZM17.61 20.644h2.039L6.486 3.24H4.298L17.61 20.644Z" />
        </svg>
      </a>
      <button
        type="button"
        disabled={!canOpen}
        aria-label={label}
        title={label}
        onClick={() => { if (canOpen && community.data?.url) window.open(community.data.url, "_blank", "noopener,noreferrer"); }}
        className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] ${canOpen ? "hover:text-[var(--gold-bright)]" : "cursor-not-allowed opacity-40"}`}
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.8 3.4 18.5 20c-.25 1.17-.9 1.46-1.83.91l-5.03-3.71-2.43 2.34c-.27.27-.5.5-1.02.5l.36-5.12 9.32-8.42c.4-.36-.09-.56-.62-.2L5.73 13.55.79 12c-1.07-.33-1.09-1.07.22-1.58L20.33 2.97c.89-.33 1.67.2 1.47.43Z" />
        </svg>
      </button>
    </div>
  );
}
