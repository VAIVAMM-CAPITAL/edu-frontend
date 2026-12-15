"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Lock, Radio } from "lucide-react";
import { isAxiosError } from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LearningSurface, Panel } from "@/components/learning/learning-surface";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";

type Audience = "instructor" | "admin" | "learner";
type Session = {
  id: string;
  title: string;
  tier: 2 | 3;
  announcementAt: string;
  startsAt: string;
  endsAt: string;
  cancelledAt?: string | null;
};
type InstructorCalendar = { sessions: Session[]; busy: { startsAt: string; endsAt: string }[] };
type LearnerAccess = { tier: 2 | 3 | null; expiresAt: string | null; sessions: Session[] };

const names = { 2: "King’s Circle", 3: "Elite Circle" };
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});
const formatDate = (date: string) => dateFormat.format(new Date(date)) + " IST";

export function LiveClassesPage({ audience }: { audience: Audience }) {
  const user = useAuthStore((state) => state.user);
  const role = { admin: "PLATFORM_ADMIN", instructor: "INSTRUCTOR", learner: "LEARNER" }[audience];
  const enabled = process.env.NEXT_PUBLIC_LIVE_CLASSES_ENABLED === "true";
  const queryClient = useQueryClient();
  const key = ["live-classes", audience, user?.id];
  const [selected, setSelected] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState("");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!enabled || user?.role !== role) return;
    const timer = window.setInterval(() => setNow(Date.now()), selected ? 1_000 : 5_000);
    return () => window.clearInterval(timer);
  }, [enabled, role, selected, user?.role]);
  const endpoint = `/live-classes/${audience}`;
  const query = useQuery({
    queryKey: key,
    enabled: enabled && user?.role === role,
    refetchInterval: 15_000,
    cacheTime: 0,
    queryFn: async () => (await apiClient.get<Session[] | LearnerAccess | InstructorCalendar>(endpoint)).data,
  });
  const update = useMutation({
    mutationFn: async ({ id, body }: { id?: string; body?: object }) => {
      await apiClient.post(id ? `${endpoint}/${id}/cancel` : endpoint, body);
    },
    onSuccess: async (_data, variables) => {
      setFormMessage(variables.id ? "Class cancelled." : "Class scheduled.");
      await queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (error) => {
      const message = isAxiosError(error) ? error.response?.data?.message : undefined;
      const conflict = isAxiosError(error) ? error.response?.data : undefined;
      if (conflict?.code === "LIVE_SLOT_CONFLICT" && typeof conflict.reservedUntil === "string") {
        setFormMessage(`Time reserved until ${formatDate(conflict.reservedUntil)}. Choose another announcement time.`);
        void queryClient.invalidateQueries({ queryKey: key });
        return;
      }
      setFormMessage(typeof message === "string" ? message : "The change could not be saved.");
    },
  });

  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const date = new Date(`${data.get("announcementAt")}:00+05:30`);
    if (!Number.isFinite(date.getTime())) {
      setFormMessage("Enter a valid announcement time.");
      return;
    }
    setFormMessage("");
    update.mutate({ body: {
      title: String(data.get("title")),
      tier: Number(data.get("tier")),
      announcementAt: date.toISOString(),
      durationMinutes: Number(data.get("duration")),
    } });
  }

  if (!enabled || (user && user.role !== role)) {
    return <LearningSurface><p>Live Classes are unavailable.</p></LearningSurface>;
  }
  const payload = query.data;
  const access = payload && "expiresAt" in payload ? payload : undefined;
  const busy = payload && "busy" in payload ? payload.busy : [];
  const sessions = Array.isArray(payload) ? payload : payload?.sessions ?? [];
  const selectedClass = sessions.find((session) => session.id === selected);
  const secondsRemaining = selectedClass
    ? Math.max(0, Math.ceil((Date.parse(selectedClass.startsAt) - now) / 1000))
    : 0;

  return (
    <LearningSurface width="wide" className="space-y-5">
      <header className="rounded-2xl bg-[#1b1a17] p-5 text-[#f8edd6] sm:p-8">
        <Radio className="mb-3 text-[#d8b767]" aria-hidden="true" />
        <h1 className="text-2xl font-semibold sm:text-3xl">Live Classes</h1>
        <p className="mt-2 text-sm text-[#e1d5bf]">{{
          instructor: "Schedule and manage your instructor-led classes.",
          admin: "Monitor the class schedule and cancellations.",
          learner: "See your class schedule and access status.",
        }[audience]}</p>
      </header>
      {query.isLoading ? <p role="status">Loading live classes…</p> : query.isError ?
        <Panel className="p-4"><p role="alert">Live Classes are unavailable right now.</p>
          <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>Try again</Button>
        </Panel> : <>
          {audience === "instructor" && <Panel className="p-4 sm:p-5">
            <h2 className="text-lg font-semibold">Schedule a class</h2>
            {busy.length > 0 && <details className="mt-3 rounded-lg border p-3 text-sm">
              <summary className="cursor-pointer font-medium">Reserved times from other instructors ({busy.length})</summary>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {busy.map((slot) => <li key={slot.startsAt}>
                  {formatDate(slot.startsAt)} to {formatDate(slot.endsAt)}
                </li>)}
              </ul>
            </details>}
            <form onSubmit={schedule} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1 text-sm">Title<Input name="title" required maxLength={160} /></label>
              <label className="grid gap-1 text-sm">Audience<select name="tier" className="h-10 rounded-md border bg-background px-3">
                <option value="2">{names[2]}</option><option value="3">{names[3]}</option>
              </select></label>
              <label className="grid min-w-0 gap-1 text-sm">Announcement time (IST)<Input name="announcementAt" type="datetime-local" required /></label>
              <label className="grid gap-1 text-sm">Duration (minutes)<Input name="duration" type="number" min={15} max={240} defaultValue={60} required /></label>
              <p className="text-sm text-muted-foreground sm:col-span-2">The waiting period lasts 15 minutes. Hosting is unavailable while the meeting provider is disabled.</p>
              <Button type="submit" disabled={update.isPending} className="w-fit">Schedule class</Button>
            </form>
            {formMessage && <p role="status" className="mt-3 text-sm">{formMessage}</p>}
          </Panel>}
          {access && !access.expiresAt && <Panel className="space-y-2 p-5">
            <Lock aria-hidden="true" className="size-5" />
            <h2 className="font-semibold">{access.tier ? `${names[access.tier]} Live Classes` : "Live Classes unavailable for your plan"}</h2>
            {access.tier && <p className="text-sm text-muted-foreground">An active live add-on is required. Checkout is currently unavailable.</p>}
          </Panel>}
          {access?.expiresAt && <p className="text-sm">Access ends {formatDate(access.expiresAt)}.</p>}
          {(audience !== "learner" || access?.expiresAt) && <Panel className="p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays size={18} aria-hidden="true" /> Class schedule</h2>
            {sessions.length === 0 && <p className="mt-3 text-sm text-muted-foreground">{audience === "instructor" ? "You have no classes scheduled." : "No classes to show."}</p>}
            <ul className="mt-2 divide-y">
              {sessions.map((session) => (
                <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-medium">{session.title}</h3>
                    <p className="text-sm text-muted-foreground">{names[session.tier]} · {formatDate(session.startsAt)}{session.cancelledAt ? " · Cancelled" : ""}</p>
                  </div>
                  {audience === "learner" && now >= Date.parse(session.announcementAt) &&
                    <Button variant="outline" onClick={() => setSelected(session.id)}>Waiting room</Button>}
                  {audience === "instructor" && !session.cancelledAt && now < Date.parse(session.endsAt) &&
                    <Button variant="outline" disabled={update.isPending} onClick={() => {
                      if (window.confirm("Cancel this live class?")) update.mutate({ id: session.id });
                    }}>Cancel class</Button>}
                </li>
              ))}
            </ul>
          </Panel>}
          {selectedClass && <Panel className="space-y-2 p-5">
            <h2 className="font-semibold">Waiting room · {selectedClass.title}</h2>
            <p className="text-sm">Scheduled start {formatDate(selectedClass.startsAt)}. {secondsRemaining > 0 ? `Waiting period ends in ${Math.floor(secondsRemaining / 60)}m ${secondsRemaining % 60}s.` : "The waiting period has ended."}</p>
            <p className="text-sm text-muted-foreground">Video hosting is unavailable in this preview.</p>
            <Button variant="outline" onClick={() => setSelected(null)}>Close waiting room</Button>
          </Panel>}
        </>}
    </LearningSurface>
  );
}
