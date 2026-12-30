"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Grid2X2, LayoutPanelTop, MessageSquare, Send, Settings, Smile, X, LogOut, Mic, MicOff, Monitor, MonitorOff, MoreHorizontal, Radio, UserRound, Users, Video, VideoOff, Volume2 } from "lucide-react";
import { isAxiosError } from "axios";
import { Room, RoomEvent, Track, type Participant, type RemoteParticipant, type RemoteTrack } from "livekit-client";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { securitySnapshot } from "@/lib/session-security";
import { apiClient } from "@/lib/api/client";

import styles from "./live-video-room.module.css";

const reactions = ["👍", "👏", "❤️", "🎉", "😊"];
type Pane = "chat" | "participants" | "settings";
type GroupMessage = { id: string; senderId: string; sender: string; text: string; time: number };
type Message = { id?: string; sender: string; text: string; time: number; own?: boolean; direct?: boolean; system?: boolean };

function canUseDevice(room: Room, source: Track.Source) {
  const permission = room.localParticipant.permissions;
  return Boolean(permission?.canPublish && (
    !permission.canPublishSources.length || permission.canPublishSources.includes(Track.sourceToProto(source))
  ));
}

function VideoTrack({ track }: { track: Track }) {
  const element = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!element.current) return;
    const video = element.current;
    track.attach(video);
    return () => { track.detach(video); };
  }, [track]);
  return <video ref={element} autoPlay playsInline muted className="bg-black" />;
}

export function LiveVideoRoom({ classId, host, title, scheduledTime, secondsRemaining, onLeave }: {
  classId: string; host: boolean; title: string; scheduledTime: string; secondsRemaining: number; onLeave: () => void;
}) {
  const [room] = useState(() => new Room({ adaptiveStream: true, dynacast: true }));
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removal, setRemoval] = useState<{ identity: string; name: string } | null>(null);
  const [message, setMessage] = useState("");
  const [, refresh] = useState(0);
  const active = useRef(false);
  const expiryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [view, setView] = useState<"gallery" | "speaker" | null>(null);
  const [pane, setPane] = useState<Pane | null>(null);
  const paneRef = useRef<Pane | null>(null);
  const [localMessages, setMessages] = useState<Message[]>([]);
  const [groupMessages, setGroupMessages] = useState<GroupMessage[]>([]);
  const messages: Message[] = [...localMessages, ...groupMessages.map(({ senderId, ...item }) => ({
    ...item,
    own: senderId === room.localParticipant.identity,
    sender: senderId === room.localParticipant.identity ? "You" : item.sender,
  }))];
  messages.sort((a, b) => a.time - b.time);
  const [unread, setUnread] = useState(0);
  const [recipient, setRecipient] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceKind, setDeviceKind] = useState<MediaDeviceKind | null>(null);
  const [connectedAt, setConnectedAt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const feed = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    stage.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  useEffect(() => {
    if (!connected) return;
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - connectedAt) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [connected, connectedAt]);

  useEffect(() => {
    if (pane === "chat" && feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [localMessages, groupMessages, pane]);

  useEffect(() => {
    if (!connected) return;
    const controller = new AbortController();
    let timer: number;
    let latestId: string | undefined;
    async function pollChat() {
      try {
        const { data } = await apiClient.get<GroupMessage[]>(`/live-classes/${classId}/messages`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (data.at(-1)?.id === latestId) return;
        const newMessages = data.slice(data.findIndex((item) => item.id === latestId) + 1);
        latestId = data.at(-1)?.id;
        setGroupMessages(data);
        const incoming = newMessages.filter((item) => item.senderId !== room.localParticipant.identity).length;
        if (incoming && paneRef.current !== "chat") setUnread((count) => count + incoming);
      } catch {
        // Retry on the next poll, including during a temporary room reconnect.
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(pollChat, 1500);
      }
    }
    void pollChat();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [classId, connected, room]);

  function showPane(next: Pane | null) {
    paneRef.current = next;
    setPane(next);
    if (next === "chat") setUnread(0);
  }

  useEffect(() => {
    active.current = true;
    const update = () => refresh((value) => value + 1);
    const disconnected = () => {
      if (expiryTimer.current) clearTimeout(expiryTimer.current);
      setConnected(false);
      paneRef.current = null;
      setPane(null);
      setMessages([]);
      setGroupMessages([]);
      setUnread(0);
      setRecipient("");
      setDraft("");
    };
    const updateEvents = [RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed,
      RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished,
      RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.AudioPlaybackStatusChanged,
      RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.Reconnected, RoomEvent.ActiveSpeakersChanged];
    updateEvents.forEach((event) => room.on(event, update));
    room.on(RoomEvent.Disconnected, disconnected);
    const handleInstructorControl = (_payload: Uint8Array, sender?: { metadata?: string }, _kind?: unknown, topic?: string) => {
      if (host || sender?.metadata !== "instructor") return;
      if (topic === "request-camera" && canUseDevice(room, Track.Source.Camera)) {
        setMessage("The instructor has asked you to turn on your camera.");
      }
    };
    const messageTopics = ["class-direct", "class-reaction"] as const;
    for (const topic of messageTopics) {
      room.registerTextStreamHandler(topic, (reader, sender) => {
        if (reader.info.size === undefined || reader.info.size > 4000) return;
        void reader.readAll().then((value) => {
          if (!active.current) return;
          const text = value.trim().slice(0, 1000);
          if (!text || (topic === "class-reaction" && !reactions.includes(text))) return;
          const name = room.remoteParticipants.get(sender.identity)?.name || "Participant";
          const message = { sender: name, text, time: Date.now(), direct: topic === "class-direct" };
          setMessages((items) => [...items.slice(-499), message]);
          if (paneRef.current !== "chat") setUnread((count) => count + 1);
        }).catch(() => {});
      });
    }
    const notice = (participant: RemoteParticipant, event: "joined" | "left") => {
      const text = `${participant.name || "A participant"} ${event} the room.`;
      setMessages((items) => [...items.slice(-499), { sender: "", text, time: Date.now(), system: true }]);
    };
    const joined = (participant: RemoteParticipant) => notice(participant, "joined");
    const left = (participant: RemoteParticipant) => notice(participant, "left");
    room.on(RoomEvent.ParticipantConnected, joined);
    room.on(RoomEvent.ParticipantDisconnected, left);
    room.on(RoomEvent.DataReceived, handleInstructorControl);
    const updateDevicePermissions = () => {
      update();
      if (host) return;
      const local = room.localParticipant;
      for (const source of [Track.Source.Camera, Track.Source.Microphone]) {
        const track = local.getTrackPublication(source)?.track;
        if (track && !canUseDevice(room, source)) {
          track.stop();
          void local.unpublishTrack(track, true).catch(() => {});
        }
      }
    };
    room.on(RoomEvent.ParticipantPermissionsChanged, updateDevicePermissions);
    const lock = () => { void room.disconnect(); };
    window.addEventListener("pk-session-locked", lock);
    return () => {
      active.current = false;
      if (expiryTimer.current) clearTimeout(expiryTimer.current);
      updateEvents.forEach((event) => room.off(event, update));
      room.off(RoomEvent.Disconnected, disconnected);
      room.off(RoomEvent.ParticipantPermissionsChanged, updateDevicePermissions);
      room.off(RoomEvent.DataReceived, handleInstructorControl);
      messageTopics.forEach((topic) => room.unregisterTextStreamHandler(topic));
      room.off(RoomEvent.ParticipantConnected, joined);
      room.off(RoomEvent.ParticipantDisconnected, left);
      window.removeEventListener("pk-session-locked", lock);
      void room.disconnect();
    };
  }, [room, host]);

  useEffect(() => {
    const subscribe = (track: RemoteTrack) => {
      if (track.kind !== Track.Kind.Audio) return;
      const audio = track.attach();
      document.body.appendChild(audio);
    };
    const unsubscribe = (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) track.detach().forEach((element) => element.remove());
    };
    const clearAudio = () => {
      for (const participant of room.remoteParticipants.values()) {
        for (const publication of participant.audioTrackPublications.values()) {
          if (publication.track) unsubscribe(publication.track);
        }
      }
    };
    room.on(RoomEvent.TrackSubscribed, subscribe);
    room.on(RoomEvent.TrackUnsubscribed, unsubscribe);
    // Disconnect while these listeners are attached so SDK unsubscribe events also clean up audio.
    return () => {
      clearAudio();
      room.off(RoomEvent.TrackSubscribed, subscribe);
      room.off(RoomEvent.TrackUnsubscribed, unsubscribe);
    };
  }, [room]);

  async function run(action: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      const detail = isAxiosError(error) ? error.response?.data?.message : undefined;
      if (active.current) setMessage(typeof detail === "string" ? detail : fallback);
    } finally {
      if (active.current) setBusy(false);
    }
  }

  async function connect() {
    const sessionId = securitySnapshot().sessionId;
    const stillAuthorized = () => active.current && securitySnapshot().status === "active" &&
      securitySnapshot().sessionId === sessionId;
    const { data } = await apiClient.post<{ url: string; token: string; accessEndsAt: string }>(
      `/live-classes/${classId}/room`,
    );
    if (!stillAuthorized()) return;
    await room.connect(data.url, data.token);
    if (!stillAuthorized()) { await room.disconnect(); return; }
    setConnectedAt(Date.now());
    setConnected(true);
    expiryTimer.current = setTimeout(() => {
      void room.disconnect();
      setMessage("Your scheduled class access has ended.");
    }, Math.max(0, Date.parse(data.accessEndsAt) - Date.now()));
    await room.startAudio();
  }

  async function moderate(source: "microphone" | "camera", blocked = true) {
    const { data } = await apiClient.post<{ failed: number }>(`/live-classes/${classId}/moderate`, { source, blocked });
    setMessage(data.failed
      ? `Could not update ${source} permissions for ${data.failed} learners. Retry the control.`
      : `Learner ${source} access ${blocked ? "blocked" : "allowed"}.`);
  }

  const local = room.localParticipant;
  const cameraAllowed = host || canUseDevice(room, Track.Source.Camera);
  const microphoneAllowed = host || canUseDevice(room, Track.Source.Microphone);
  const participants = [local, ...room.remoteParticipants.values()];
  const presenter = host ? local : participants.find((participant) => participant.metadata === "instructor");
  const screenOwner = participants.find((participant) => {
    const screen = participant.getTrackPublication(Track.Source.ScreenShare);
    return screen?.track && !screen.isMuted;
  });
  const primary = screenOwner ?? room.activeSpeakers[0] ?? presenter ?? local;
  const speakerView = view ? view === "speaker" : Boolean(screenOwner || room.activeSpeakers.length || presenter);
  const columns = participants.length <= 2 ? participants.length : Math.ceil(Math.sqrt(participants.length));
  const galleryStyle = { "--columns": columns, "--rows": Math.ceil(participants.length / columns) } as CSSProperties;

  async function sendMessage(value: string, reaction = false) {
    const text = value.trim();
    if (!connected || !text || sending) return;
    const direct = !reaction && Boolean(recipient);
    if ((direct || reaction) && !room.localParticipant.permissions?.canPublishData) {
      setMessage("Rejoin the class to enable messages.");
      return;
    }
    if (direct && !room.remoteParticipants.has(recipient)) {
      setMessage("This participant has left the class.");
      return;
    }
    setSending(true);
    try {
      if (direct || reaction) {
        await local.sendText(text, {
          topic: reaction ? "class-reaction" : "class-direct",
          ...(direct ? { destinationIdentities: [recipient] } : {}),
        });
        const sender = direct ? `You → ${room.remoteParticipants.get(recipient)?.name || "Participant"}` : "You";
        setMessages((items) => [...items.slice(-499), { sender, text, time: Date.now(), own: true, direct }]);
      } else {
        await apiClient.post(`/live-classes/${classId}/messages`, { text });
      }
      if (!reaction) setDraft("");
    } catch {
      setMessage("Your message could not be sent. Try again.");
    } finally {
      setSending(false);
    }
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function openDevices(kind: MediaDeviceKind | null) {
    setDeviceKind(kind);
    showPane("settings");
    void run(async () => setDevices(await Room.getLocalDevices(undefined, false)), "Device list is unavailable.");
  }

  function tile(participant: Participant, share = false) {
    const video = participant.getTrackPublication(share ? Track.Source.ScreenShare : Track.Source.Camera);
    const name = participant.name || "Participant";
    const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
    return <article key={participant.identity} className={styles.tile} data-speaking={participant.isSpeaking}>
      {video?.track && !video.isMuted ? <VideoTrack track={video.track} /> :
        <span aria-hidden="true" className={styles.avatar}>{initials || <UserRound />}</span>}
      <span className={styles.name}>
        {participant.isMicrophoneEnabled ? <Mic size={13} aria-label="Microphone on" /> : <MicOff size={13} aria-label="Microphone muted" />}
        <span className="truncate">{name}{participant === local ? " (you)" : ""}{share ? " · Sharing screen" : ""}</span>
      </span>
    </article>;
  }

  const leave = () => { void room.disconnect(); onLeave(); };
  const togglePane = (target: Pane) => showPane(pane === target ? null : target);
  const timer = [Math.floor(elapsed / 60), elapsed % 60].map((value) => String(value).padStart(2, "0")).join(":");

  return createPortal(
    <section ref={stage} tabIndex={-1} aria-label={`Live class · ${title}`} className={styles.room}>
      <header className={styles.header}>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold">{title}</h1>
          <p className="truncate text-[11px] text-slate-400">{scheduledTime}</p>
        </div>
        <span className="shrink-0 rounded-full border border-white/15 px-2 py-1 text-xs">
          {connected ? `● Live · ${timer}` : host ? "Host room" : "Waiting room"}
        </span>
        {connected && <button type="button" className={styles.smallButton} onClick={() => setView(speakerView ? "gallery" : "speaker")}>
          {speakerView ? <Grid2X2 size={15} className="mr-1 inline" /> : <LayoutPanelTop size={15} className="mr-1 inline" />}
          {speakerView ? "Gallery View" : "Speaker View"}
        </button>}
      </header>
      <div className={styles.body} data-pane={connected && pane ? "open" : "closed"}>
        <main className={styles.stage}>
          {connected ? speakerView ?
            <div className={styles.speaker} data-single={participants.length === 1}>
              {tile(primary, primary === screenOwner)}
              {participants.length > 1 && <div className={styles.filmstrip} style={{ "--filmstrip-columns": participants.length - 1 } as CSSProperties} aria-label="Participant filmstrip">
                {participants.filter((participant) => participant !== primary).map((participant) => tile(participant))}
              </div>}
            </div> : <div className={styles.gallery} style={galleryStyle} aria-label="Gallery">
              {participants.map((participant) => tile(participant, participant === screenOwner))}
            </div> : <div className="grid place-items-center">
              <div className="grid justify-items-center gap-3 text-center">
                <Radio size={28} className="text-amber-400" aria-hidden="true" />
                <p className="text-sm text-slate-300">{secondsRemaining > 0
                  ? `Starts in ${Math.floor(secondsRemaining / 60)}m ${secondsRemaining % 60}s`
                  : host ? "Ready to start your class" : "Your class is ready to join"}</p>
                {secondsRemaining === 0 && <button type="button" className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-black disabled:opacity-50"
                  disabled={busy} onClick={() => void run(connect, "Could not connect to the live room. Try again.")}>
                  {busy ? "Connecting…" : host ? "Start class" : "Join live class"}
                </button>}
              </div>
            </div>}
        </main>
        {connected && pane && <aside className={styles.pane} aria-label="Meeting side pane">
          <div className="flex shrink-0 items-center gap-2 border-b border-white/10 p-3">
            <h2 className="min-w-0 flex-1 text-sm font-semibold">{{ chat: "In-call messages", participants: "Participants", settings: "Device settings" }[pane]}</h2>
            <button type="button" className={styles.smallButton} aria-label="Close side pane" onClick={() => showPane(null)}><X size={16} /></button>
          </div>
          {pane !== "settings" && <div className="flex shrink-0 gap-1 px-3 pt-2">
            <button type="button" aria-pressed={pane === "chat"} className={styles.smallButton} onClick={() => showPane("chat")}>Chat</button>
            <button type="button" aria-pressed={pane === "participants"} className={styles.smallButton} onClick={() => showPane("participants")}>Participants ({participants.length})</button>
          </div>}
          {pane === "chat" && <>
            <div ref={feed} role="log" aria-label="Messages" className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
              {messages.length === 0 && <p className="text-xs text-slate-400">No messages yet.</p>}
              {messages.map((item, index) => item.system
                ? <p key={index} className="text-center text-xs text-slate-400">{item.text}</p>
                : <div key={item.id ?? index} className={`w-fit max-w-full rounded-lg p-2 ${item.own ? "ml-auto bg-[#323049]" : "bg-[#252931]"}`}>
                    <p className="break-words text-xs text-slate-300">{item.sender}{item.direct ? " · Direct" : ""} · {new Date(item.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                    <p className="whitespace-pre-wrap break-words text-sm">{item.text}</p>
                  </div>)}
            </div>
            <form onSubmit={submitMessage} className="grid shrink-0 gap-2 border-t border-white/10 p-3">
              <label className="flex items-center gap-2 text-xs">To
                <select aria-label="Message recipient" value={recipient} onChange={(event) => setRecipient(event.target.value)} className="min-w-0 flex-1">
                  <option value="">Everyone</option>
                  {recipient && !room.remoteParticipants.has(recipient) && <option value={recipient} disabled>Participant left</option>}
                  {[...room.remoteParticipants.values()].map((participant) => <option key={participant.identity} value={participant.identity}>{participant.name || "Participant"}</option>)}
                </select>
              </label>
              <textarea aria-label="Message" placeholder="Write a message" maxLength={1000}
                rows={Math.min(4, Math.max(2, draft.split("\n").length))} value={draft}
                onChange={(event) => setDraft(event.target.value)} className="w-full resize-none text-sm [field-sizing:content] min-h-14 max-h-28"
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }} />
              <div className="flex items-center justify-between gap-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><button type="button" className={styles.smallButton} aria-label="Add emoji"><Smile size={17} /></button></DropdownMenuTrigger>
                  <DropdownMenuContent>{reactions.map((emoji) => <DropdownMenuItem key={emoji} onSelect={() => setDraft((value) => (value + emoji).slice(0, 1000))}>{emoji}</DropdownMenuItem>)}</DropdownMenuContent>
                </DropdownMenu>
                <button type="submit" disabled={!draft.trim() || sending || Boolean(recipient && !room.remoteParticipants.has(recipient))} className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-50"><Send size={14} /> Send</button>
              </div>
            </form>
          </>}
          {pane === "participants" && <ul className="min-h-0 flex-1 divide-y divide-white/10 overflow-y-auto p-3">
            {participants.map((participant) => <li key={participant.identity} className="flex items-center gap-2 py-2">
              <UserRound size={18} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm">{participant.name || "Participant"}{participant === local ? " (you)" : ""}</span>
              {participant.isMicrophoneEnabled ? <Mic size={15} aria-label="Microphone on" /> : <MicOff size={15} aria-label="Microphone muted" />}
              {host && participant !== local && participant.metadata === "learner" &&
                <button type="button" className={styles.smallButton} onClick={() => setRemoval({ identity: participant.identity, name: participant.name || "Participant" })}>Remove</button>}
            </li>)}
          </ul>}
          {pane === "settings" && <div className="min-h-0 space-y-3 overflow-y-auto p-3">
            {(["audioinput", "videoinput"] as const).filter((kind) => !deviceKind || kind === deviceKind).map((kind) => {
              const allowed = kind === "audioinput" ? microphoneAllowed : cameraAllowed;
              const options = devices.filter((device) => device.kind === kind && device.deviceId);
              return <label key={kind} className="grid gap-1 text-sm">{kind === "audioinput" ? "Microphone" : "Camera"}
                <select value={room.getActiveDevice(kind) ?? ""} disabled={!allowed || busy || !options.length}
                  onChange={(event) => {
                    const device = event.target.value;
                    if (device && (host || canUseDevice(room, kind === "audioinput" ? Track.Source.Microphone : Track.Source.Camera))) {
                      void run(async () => {
                        if (!await room.switchActiveDevice(kind, device)) throw new Error("Device switch failed");
                        refresh((value) => value + 1);
                      }, "Could not switch devices.");
                    }
                  }}>
                  <option value="" disabled>{allowed ? "Default device" : "Blocked by instructor"}</option>
                  {options.map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Device ${index + 1}`}</option>)}
                </select>
              </label>;
            })}
            <button type="button" className={styles.smallButton} onClick={() => openDevices(deviceKind)}>Refresh devices</button>
          </div>}
        </aside>}
      </div>
      <footer className={styles.toolbar}>
        {message && <p role="status" className="w-full text-center text-xs text-slate-300 lg:col-span-3">{message}</p>}
        {connected && <>
          <div className="flex flex-wrap items-center justify-center lg:justify-start">
          <div className="flex items-center">
            <button type="button" className={styles.control} disabled={busy || !microphoneAllowed}
              onClick={() => (host || canUseDevice(room, Track.Source.Microphone)) && void run(() => local.setMicrophoneEnabled(!local.isMicrophoneEnabled), "Could not change microphone.")}>
              {local.isMicrophoneEnabled ? <Mic size={19} /> : <MicOff size={19} />}{!microphoneAllowed ? "Mic blocked" : local.isMicrophoneEnabled ? "Mute" : "Unmute"}
            </button>
            <button type="button" className={styles.smallButton} aria-label="Select microphone" disabled={!microphoneAllowed} onClick={() => openDevices("audioinput")}><ChevronDown size={13}/></button>
          </div>
          <div className="flex items-center">
            <button type="button" className={styles.control} disabled={busy || !cameraAllowed}
              onClick={() => (host || canUseDevice(room, Track.Source.Camera)) && void run(() => local.setCameraEnabled(!local.isCameraEnabled), "Could not change camera.")}>
              {local.isCameraEnabled ? <Video size={19} /> : <VideoOff size={19} />}{!cameraAllowed ? "Video blocked" : local.isCameraEnabled ? "Stop Video" : "Start Video"}
            </button>
            <button type="button" className={styles.smallButton} aria-label="Select camera" disabled={!cameraAllowed} onClick={() => openDevices("videoinput")}><ChevronDown size={13}/></button>
          </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1">
          <button type="button" className={styles.control} aria-pressed={pane === "participants"} onClick={() => togglePane("participants")}><Users size={19} /><span>Participants <span className="rounded bg-white/15 px-1">{participants.length}</span></span></button>
          <button type="button" className={styles.control} aria-pressed={pane === "chat"} onClick={() => togglePane("chat")}><MessageSquare size={19} /> Chat
            {unread > 0 && <span aria-label={`${unread} unread messages`} className="absolute right-1 top-0 rounded-full bg-red-600 px-1 font-semibold">{unread > 99 ? "99+" : unread}</span>}
          </button>
          {host && <button type="button" className={styles.control} disabled={busy}
            onClick={() => void run(() => local.setScreenShareEnabled(!local.isScreenShareEnabled), "Could not change screen sharing.")}>
            {local.isScreenShareEnabled ? <MonitorOff size={19} className="text-emerald-400"/> : <Monitor size={19} className="text-emerald-400"/>}
            {local.isScreenShareEnabled ? "Stop Share" : "Share Screen"}
          </button>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button type="button" className={styles.control}><Smile size={19} /> Reactions</button></DropdownMenuTrigger>
            <DropdownMenuContent>{reactions.map((emoji) => <DropdownMenuItem key={emoji} onSelect={() => void sendMessage(emoji, true)}>{emoji}</DropdownMenuItem>)}</DropdownMenuContent>
          </DropdownMenu>
          <button type="button" className={styles.control} onClick={() => pane === "settings" ? showPane(null) : openDevices(null)}><Settings size={19} /> Settings</button>
          {!room.canPlaybackAudio && <button type="button" className={styles.control} onClick={() => void run(() => room.startAudio(), "Audio playback could not start.")}><Volume2 size={19} /> Enable audio</button>}
          {host && <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={styles.control} aria-label="Meeting controls" disabled={busy}><MoreHorizontal size={19} /> Controls</button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void run(() => moderate("microphone"), "Could not mute learners.")}>Mute all learners</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void run(() => moderate("camera"), "Could not turn off learner cameras.")}>Turn off all learner cameras</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void run(() => moderate("microphone", false), "Could not allow learner microphones.")}>Allow learner microphones</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void run(() => moderate("camera", false), "Could not allow learner cameras.")}>Allow learner cameras</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void run(async () => {
                await local.publishData(new Uint8Array([1]), { reliable: true, topic: "request-camera" });
                setMessage("Camera request sent to learners.");
              }, "Could not send the camera request.")}>Ask all learners to turn on cameras</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>}
          </div>
        </>}
        <button type="button" className="ml-2 inline-flex min-h-9 lg:col-start-3 lg:justify-self-end items-center gap-2 rounded-lg bg-[#dc2626] px-4 text-sm font-semibold text-white hover:bg-red-700" onClick={leave}><LogOut size={16} /> {connected ? "Leave" : "Back"}</button>
      </footer>
      {removal && <ConfirmDialog
        open
        onOpenChange={(open) => { if (!open) setRemoval(null); }}
        title="Remove participant?"
        description={`${removal.name} will be disconnected from this meeting.`}
        confirmText="Remove participant"
        variant="destructive"
        onConfirm={() => void run(async () => {
          await apiClient.post(`/live-classes/${classId}/remove-participant`, { identity: removal.identity });
          setMessage(`${removal.name} was removed from the meeting.`);
        }, "Could not remove this participant.")}
      />}
    </section>,
    document.body,
  );
}
