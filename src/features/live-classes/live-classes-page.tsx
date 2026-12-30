"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CalendarPlus, Lock, Plus, Radio, Video, X } from "lucide-react";
import { isAxiosError } from "axios";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LearningSurface, Panel } from "@/components/learning/learning-surface";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";

import { formatLiveDate as formatDate, liveTierNames as names, useLearnerLiveSchedule } from "./learner-live-schedule";
import { LiveVideoRoom } from "./live-video-room";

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

export function LiveClassesPage({ audience }: { audience: Audience }) {
  const user = useAuthStore((state) => state.user);
  const role = { admin: "PLATFORM_ADMIN", instructor: "INSTRUCTOR", learner: "LEARNER" }[audience];
  const enabled = process.env.NEXT_PUBLIC_LIVE_CLASSES_ENABLED === "true";
  const learnerSchedule = useLearnerLiveSchedule();
  const queryClient = useQueryClient();
  const key = ["live-classes", audience, user?.id];
  const [selected, setSelected] = useState<string | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleError, setScheduleError] = useState("");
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
      if (!variables.id) setScheduleOpen(false);
      setFormMessage(variables.id ? "Class cancelled." : "Class scheduled.");
      await queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (error, variables) => {
      const showError = variables.id ? setFormMessage : setScheduleError;
      const message = isAxiosError(error) ? error.response?.data?.message : undefined;
      const conflict = isAxiosError(error) ? error.response?.data : undefined;
      if (conflict?.code === "LIVE_SLOT_CONFLICT" && typeof conflict.reservedUntil === "string") {
        showError(`Time reserved until ${formatDate(conflict.reservedUntil)}. Choose another announcement time.`);
        void queryClient.invalidateQueries({ queryKey: key });
        return;
      }
      showError(typeof message === "string" ? message : "The change could not be saved.");
    },
  });

  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const date = new Date(`${data.get("announcementAt")}:00+05:30`);
    if (!Number.isFinite(date.getTime())) {
      setScheduleError("Enter a valid announcement time.");
      return;
    }
    setScheduleError("");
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
  const listedClasses: Omit<Session, "announcementAt">[] = audience === "learner" ? learnerSchedule.data ?? [] : sessions;
  const joinableClasses = new Map(sessions.map((item) => [item.id, item]));
  const selectedClass = sessions.find((session) => session.id === selected);
  const secondsRemaining = selectedClass
    ? Math.max(0, Math.ceil((Date.parse(selectedClass.startsAt) - now) / 1000))
    : 0;

  return (
    <LearningSurface width="wide" className="space-y-5">
      <header className="rounded-2xl bg-[#1b1a17] p-5 text-[#f8edd6] sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
        <Radio className="mb-3 text-[#d8b767]" aria-hidden="true" />
        <h1 className="text-2xl font-semibold sm:text-3xl">Live Classes</h1>
        <p className="mt-2 text-sm text-[#e1d5bf]">{{
          instructor: "Schedule and manage your instructor-led classes.",
          admin: "Monitor the class schedule and cancellations.",
          learner: "See your class schedule and access status.",
        }[audience]}</p>
        </div>
        {audience === "instructor" && <Dialog open={scheduleOpen} onOpenChange={(open) => {
          if (update.isPending) return;
          setScheduleError("");
          setScheduleOpen(open);
        }}>
          <DialogTrigger asChild>
            <Button className="bg-[#d8b767] text-[#1b1a17] hover:bg-[#e7c878]" disabled={!query.data || query.isError}>
              <Plus aria-hidden="true" /> Start Class
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-xl p-4 sm:p-6">
            <DialogHeader>
              <DialogTitle>Schedule a class</DialogTitle>
              <DialogDescription>Set the audience, announcement time, and duration.</DialogDescription>
            </DialogHeader>
            {busy.length > 0 && <details className="mt-3 rounded-lg border p-3 text-sm">
              <summary className="cursor-pointer font-medium">Reserved times from other instructors ({busy.length})</summary>
              <ul className="mt-2 space-y-1 text-muted-foreground">
                {busy.map((slot) => <li key={slot.startsAt}>
                  {formatDate(slot.startsAt)} to {formatDate(slot.endsAt)}
                </li>)}
              </ul>
            </details>}
            <form onSubmit={schedule} className="grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1 text-sm">Title<Input name="title" required maxLength={160} /></label>
              <label className="grid gap-1 text-sm">Audience<select name="tier" className="h-10 rounded-md border bg-background px-3">
                <option value="2">{names[2]}</option><option value="3">{names[3]}</option>
              </select></label>
              <label className="grid min-w-0 gap-1 text-sm">Announcement time (IST)<Input name="announcementAt" type="datetime-local" required /></label>
              <label className="grid gap-1 text-sm">Duration (minutes)<Input name="duration" type="number" min={15} max={240} defaultValue={60} required /></label>
              <p className="text-sm text-muted-foreground sm:col-span-2">The learner waiting room opens 15 minutes before the class starts.</p>
              {scheduleError && <p role="alert" className="text-sm text-destructive sm:col-span-2">{scheduleError}</p>}
              <DialogFooter className="gap-2 sm:col-span-2">
                <Button type="button" variant="outline" disabled={update.isPending} onClick={() => setScheduleOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={update.isPending}><CalendarPlus aria-hidden="true" /> {update.isPending ? "Scheduling…" : "Schedule class"}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>}
        </div>
      </header>
      {(query.isLoading || (audience === "learner" && learnerSchedule.isLoading)) ? <p role="status">Loading live classes…</p> : (query.isError || (audience === "learner" && learnerSchedule.isError)) ?
        <Panel className="p-4"><p role="alert">Live Classes are unavailable right now.</p>
          <Button variant="outline" className="mt-3" onClick={() => { void query.refetch(); if (audience === "learner") void learnerSchedule.refetch(); }}>Try again</Button>
        </Panel> : <>
          {formMessage && <p role="status" className="text-sm">{formMessage}</p>}

          {access && !access.expiresAt && <Panel className="space-y-2 p-5">
            <Lock aria-hidden="true" className="size-5" />
            <h2 className="font-semibold">{access.tier ? `${names[access.tier]} Live Classes` : "Live Classes unavailable for your plan"}</h2>
            {access.tier && <p className="text-sm text-muted-foreground">An active live add-on is required. Checkout is currently unavailable.</p>}
          </Panel>}
          {access?.expiresAt && <p className="text-sm">Access ends {formatDate(access.expiresAt)}.</p>}
          <Panel className="p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><CalendarDays size={18} aria-hidden="true" /> Class schedule</h2>
            {listedClasses.length === 0 && <p className="mt-3 text-sm text-muted-foreground">{audience === "instructor" ? "You have no classes scheduled." : "No classes to show."}</p>}
            <ul className="mt-2 divide-y">
              {listedClasses.map((session) => {
                const eligible = joinableClasses.get(session.id);
                const upcoming = now < Date.parse(session.startsAt);
                const ended = now >= Date.parse(session.endsAt);
                const status = session.cancelledAt ? "Cancelled" : ended ? "Ended" : upcoming ? "Scheduled" : "In session";
                return (
                  <li key={session.id} className="flex flex-col gap-4 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <Video size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h3 className="break-words font-semibold">{session.title}</h3>
                          <span className="rounded-full border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{status}</span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{names[session.tier]} · {formatDate(session.startsAt)}</p>
                      </div>
                    </div>
                    {!session.cancelledAt && !ended && <div className="flex flex-wrap gap-2 lg:shrink-0">
                      {audience === "learner" && !eligible && <span className="text-sm text-muted-foreground">Access required</span>}
                      {audience === "learner" && eligible && now >= Date.parse(eligible.announcementAt) &&
                        <Button className="gap-2" onClick={() => setSelected(session.id)}>
                          <Video size={16} aria-hidden="true" /> Waiting room
                        </Button>}
                      {audience === "instructor" && <>
                        {!upcoming && <Button className="gap-2" onClick={() => setSelected(session.id)}>
                          <Video size={16} aria-hidden="true" /> Open host room
                        </Button>}
                        <Button variant="outline" className="gap-2 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={update.isPending} onClick={() => {
                          if (window.confirm("Cancel this live class?")) update.mutate({ id: session.id });
                        }}><X size={16} aria-hidden="true" /> Cancel class</Button>
                      </>}
                    </div>}
                  </li>
                );
              })}
            </ul>
          </Panel>
          {selectedClass && !selectedClass.cancelledAt && now < Date.parse(selectedClass.endsAt) &&
            <LiveVideoRoom key={selectedClass.id} classId={selectedClass.id} host={audience === "instructor"}
              title={selectedClass.title} scheduledTime={formatDate(selectedClass.startsAt)}
              secondsRemaining={secondsRemaining} onLeave={() => setSelected(null)} />}
        </>}
    </LearningSurface>
  );
}
