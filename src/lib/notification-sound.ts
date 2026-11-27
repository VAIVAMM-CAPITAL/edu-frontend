"use client";

/**
 * The "Marimba pop" unlock sound: two quick wooden notes (C5 then G5),
 * generated in the browser with the Web Audio API, so there is no audio
 * file to load or license.
 *
 * - Learners can turn it off in Settings (stored in this browser).
 * - Several unlocks at once play one sound, not a pile-up.
 * - Browsers only allow sound after the learner has interacted with the
 *   page; pressing play on a video counts. Before that it stays silent.
 */

const STORAGE_KEY = "pk-notification-sounds";
export const NOTIFICATION_SOUND_EVENT = "pk-notification-sounds-change";
const VOLUME = 0.45;
/** Unlocks closer together than this share one sound. */
const REPEAT_GAP_MS = 1500;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

let context: AudioContext | null = null;
let lastPlayedAt = 0;

/** On by default; off only when the learner turned it off. */
export function notificationSoundsEnabled(): boolean {
    try {
        return window.localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
        return true;
    }
}

export function setNotificationSoundsEnabled(enabled: boolean) {
    try {
        window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    } catch {
        /* Private mode or blocked storage: the switch still works for this visit. */
    }
    window.dispatchEvent(new Event(NOTIFICATION_SOUND_EVENT));
}

function audioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const Context = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Context) return null;
    context ??= new Context();
    return context;
}

/** One soft note with a quick attack and natural decay, plus a faint wooden overtone. */
function note(audio: AudioContext, output: AudioNode, frequency: number, start: number) {
    const voices: Array<[number, number, number]> = [
        [frequency, 0.32, 0.32],
        [frequency * 4, 0.06, 0.06],
    ];
    for (const [pitch, level, length] of voices) {
        const oscillator = audio.createOscillator();
        const envelope = audio.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(pitch, start);
        envelope.gain.setValueAtTime(0.0001, start);
        envelope.gain.linearRampToValueAtTime(level, start + 0.004);
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
        oscillator.connect(envelope);
        envelope.connect(output);
        oscillator.start(start);
        oscillator.stop(start + length + 0.05);
    }
}

/**
 * Plays the unlock sound. `force` skips the on/off setting and the repeat
 * guard, for the "Preview" button in Settings. Never throws: a sound is a
 * nice-to-have and must not break the page.
 */
export function playUnlockSound({ force = false }: { force?: boolean } = {}) {
    try {
        if (!force && !notificationSoundsEnabled()) return;
        const now = Date.now();
        if (!force && now - lastPlayedAt < REPEAT_GAP_MS) return;
        const audio = audioContext();
        if (!audio) return;
        lastPlayedAt = now;
        const play = () => {
            const master = audio.createGain();
            master.gain.value = VOLUME;
            const limiter = audio.createDynamicsCompressor();
            master.connect(limiter);
            limiter.connect(audio.destination);
            const start = audio.currentTime + 0.02;
            note(audio, master, 523.25, start); // C5
            note(audio, master, 783.99, start + 0.11); // G5
        };
        if (audio.state === "suspended") void audio.resume().then(play, () => undefined);
        else play();
    } catch {
        /* No sound is better than an error. */
    }
}
