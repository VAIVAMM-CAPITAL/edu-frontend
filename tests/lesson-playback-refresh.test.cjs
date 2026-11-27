// The signed video URL refreshes every 8 minutes while a lesson plays. The player
// must keep playing: the hook keeps the data during a background refresh, and the
// Bunny embed URL stays pinned for the lesson so its iframe is never reloaded.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load() {
    let query = {};
    const slots = [];
    let cursor = 0;
    const react = { useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; } };
    const exports = {};
    const source = fs.readFileSync(path.join(__dirname, '../src/features/lessons/hooks/use-lesson-playback.ts'), 'utf8');
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, Date, require(name) {
        if (name === 'react') return react;
        if (name === '@tanstack/react-query') return { useQuery: () => query };
        if (name === '@/lib/store/auth-store') return { useAuthStore: () => ({ user: { id: 'u1', role: 'LEARNER' } }) };
        if (name === '@/lib/api/client') return { apiClient: {} };
        return {};
    } });
    return {
        playback: (lessonId, state) => { query = state; return exports.useLessonPlaybackUrl(lessonId); },
        pinned: (lessonId, url) => { cursor = 0; return exports.usePinnedEmbedUrl(lessonId, url); },
    };
}

const inAnHour = () => new Date(Date.now() + 3_600_000).toISOString();
const video = (token) => ({ provider: 'bunny', embedUrl: `https://iframe.mediadelivery.net/embed/1/v?token=${token}`, signedUrl: null, expiresAt: inAnHour() });

test('first load shows the loader', () => {
    const { playback } = load();
    const result = playback('lesson-1', { data: undefined, isLoading: true, isFetching: true, isError: false, error: null });
    assert.equal(result.data, undefined);
    assert.equal(result.isLoading, true);
});

test('a background refresh keeps the player on screen (the 8-minute bug)', () => {
    const { playback } = load();
    const data = video('first');
    // Fetched since this player opened, now refreshing in the background.
    const result = playback('lesson-1', { data, isLoading: false, isFetching: true, isFetchedAfterMount: true, isError: false, error: null });
    assert.equal(result.data, data);
    assert.equal(result.isLoading, false);
});

test('a player that just opened does not reuse cached data until access is re-checked', () => {
    const { playback } = load();
    const cached = video('old');
    const result = playback('lesson-1', { data: cached, isLoading: false, isFetching: true, isFetchedAfterMount: false, isError: false, error: null });
    assert.equal(result.data, undefined);
    assert.equal(result.isLoading, true);
});

test('a passing network error keeps playing; revoked access stops it', () => {
    const { playback } = load();
    const data = video('first');
    assert.equal(playback('lesson-1', { data, isLoading: false, isFetching: false, isError: true, error: { type: 'network', message: 'x' } }).data, data);
    const denied = playback('lesson-1', { data, isLoading: false, isFetching: false, isError: true, error: { type: 'access_denied', message: 'x' } });
    assert.equal(denied.data, undefined);
    assert.equal(denied.isLoading, false);
    assert.equal(denied.errorType, 'access_denied');
});

test('the Bunny embed URL stays pinned for the lesson; another lesson gets its own', () => {
    const { pinned } = load();
    const first = video('first').embedUrl;
    const refreshed = video('refreshed').embedUrl;
    assert.equal(pinned('lesson-1', first), first);
    assert.equal(pinned('lesson-1', refreshed), first, 'refresh must not reload the iframe');
    const other = video('other').embedUrl;
    assert.equal(pinned('lesson-2', other), other);
    // Player closed (no URL): the next start uses the newest URL.
    assert.equal(pinned('lesson-2', null), null);
    assert.equal(pinned('lesson-2', refreshed), refreshed);
});

test('TanStack deduplicates concurrent signed-URL checks even with staleTime zero', async () => {
    const { QueryClient } = require('@tanstack/react-query');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let checks = 0;
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    const options = { queryKey: ['lesson-playback', 'same-lesson', 'same-user', 'LEARNER'], staleTime: 0, queryFn: async () => { checks++; await pending; return video('fresh'); } };
    const requests = [client.fetchQuery(options), client.fetchQuery(options), client.fetchQuery(options)];
    assert.equal(checks, 1);
    release();
    await Promise.all(requests);
    // A later explicit mount revalidates authorization intentionally.
    await client.fetchQuery(options);
    assert.equal(checks, 2);
    client.clear();
});
