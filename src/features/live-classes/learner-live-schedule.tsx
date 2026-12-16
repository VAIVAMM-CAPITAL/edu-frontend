"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";
import { securitySnapshot, serverSecuritySnapshot, subscribeSecurity } from "@/lib/session-security";
import { useAuthStore } from "@/lib/store/auth-store";

export type ScheduledClass = {
  id: string;
  title: string;
  tier: 2 | 3;
  startsAt: string;
  endsAt: string;
};

export const liveTierNames = { 2: "King’s Circle", 3: "Elite Circle" };
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});
export const formatLiveDate = (date: string) => dateFormat.format(new Date(date)) + " IST";

function useLearnerLiveQuery<T>(kind: "schedule" | "learner") {
  const user = useAuthStore((state) => state.user);
  const session = useSyncExternalStore(subscribeSecurity, securitySnapshot, serverSecuritySnapshot);
  const enabled = process.env.NEXT_PUBLIC_LIVE_CLASSES_ENABLED === "true" &&
    user?.role === "LEARNER" && session.verified && session.status === "active" &&
    session.userId === user.id && !!session.sessionId;

  return useQuery({
    queryKey: ["live-classes", kind, user?.id, session.sessionId],
    enabled,
    refetchInterval: 15_000,
    cacheTime: 0,
    queryFn: async () => (await apiClient.get<T>(`/live-classes/${kind}`)).data,
  });
}

export const useLearnerLiveSchedule = () => useLearnerLiveQuery<ScheduledClass[]>("schedule");

export type LearnerLiveAccess = {
  tier: 2 | 3 | null;
  expiresAt: string | null;
  sessions: (ScheduledClass & { announcementAt: string })[];
};

export const useLearnerLiveAccess = () => useLearnerLiveQuery<LearnerLiveAccess>("learner");

export function LiveClassAnnouncement() {
  const pathname = usePathname();
  const session = useSyncExternalStore(subscribeSecurity, securitySnapshot, serverSecuritySnapshot);
  const schedule = useLearnerLiveSchedule();
  const access = useLearnerLiveAccess();

  // Mount the dismissible dialog separately so a fresh sign-in can show the same class again.
  if (!session.verified || session.status !== "active" || !session.sessionId ||
      pathname === "/learner/live-classes" || !schedule.data?.length) return null;

  return <AnnouncementDialog key={session.sessionId} classes={schedule.data} sessionId={session.sessionId} access={access.isError ? undefined : access.data} />;
}

function AnnouncementDialog({ classes, sessionId, access }: { classes: ScheduledClass[]; sessionId: string; access?: LearnerLiveAccess }) {
  const storageKey = "pk-live-announcements";
  const [dismissal, setDismissal] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (saved?.sessionId === sessionId && Array.isArray(saved.ids)) return saved.ids;
    } catch {}
    return [];
  });
  const next = classes.find((item) => Date.parse(item.endsAt) > Date.now() && !dismissal.includes(item.id));
  if (!next) return null;

  const requiresAccess = access && !access.sessions.some((item) => item.id === next.id);
  const needsPlan = requiresAccess && access.tier !== next.tier;
  const dismiss = () => {
    const ids = classes.map((item) => item.id);
    setDismissal(ids);
    try { sessionStorage.setItem(storageKey, JSON.stringify({ sessionId, ids })); } catch {}
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) dismiss(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md">
        <DialogHeader>
          <DialogTitle>Live class scheduled</DialogTitle>
          <DialogDescription>Check the schedule and see which classes you can join.</DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border bg-muted/40 p-4">
          <p className="break-words font-semibold">{next.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{liveTierNames[next.tier]} · {formatLiveDate(next.startsAt)}</p>
        </div>
        {requiresAccess && <div className="space-y-2 rounded-lg border p-4">
          <p className="font-medium">Live Classes add-on required</p>
          <p className="text-sm text-muted-foreground">
            {needsPlan && `This class requires ${liveTierNames[next.tier]} and an active Live Classes add-on. `}
            Add-on checkout is currently unavailable. Contact support for access and pricing.
          </p>
          <div className="flex flex-wrap gap-2">
            {needsPlan && <Button variant="outline" asChild><Link href="/#chapter-plans" onClick={dismiss}>Compare plans</Link></Button>}
            <Button variant="outline" asChild><Link href="/contact" onClick={dismiss}>Contact support</Link></Button>
          </div>
        </div>}
        <DialogFooter>
          <Button variant="outline" onClick={dismiss}>Dismiss</Button>
          <Button asChild><Link href="/learner/live-classes" onClick={dismiss}>View Live Classes</Link></Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
