const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function readModule(relative, requireStub = require) {
    const exports = {};
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, relative), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require: requireStub });
    return exports;
}
const { canTrackCourseProgress } = readModule('../src/lib/course-progress-access.ts');
const learner = { id: 'learner', role: 'LEARNER' };
const course = { courseId: 'module', instructorId: 'teacher', accessibleSectionIds: [] };
test('only authorised learners and admins can request progress; authoring previews do not track', () => {
    assert.equal(canTrackCourseProgress(undefined, learner), false);
    assert.equal(canTrackCourseProgress(course, null), false);
    assert.equal(canTrackCourseProgress(course, learner), false);
    assert.equal(canTrackCourseProgress({ ...course, hasAccess: true }, learner), true);
    assert.equal(canTrackCourseProgress({ ...course, accessibleSectionIds: ['section'] }, learner), true);
    assert.equal(canTrackCourseProgress(course, { id: 'admin', role: 'PLATFORM_ADMIN' }), true);
    assert.equal(canTrackCourseProgress({ ...course, accessibleSectionIds: ['section'] }, { id: 'teacher', role: 'INSTRUCTOR' }), false);
    assert.equal(canTrackCourseProgress({ ...course, hasAccess: true }, { id: 'teacher', role: 'INSTRUCTOR' }), true);
});
function hookHarness() {
    let auth = { user: learner, token: 'test-only-token', isHydrated: true };
    let error, calls = 0;
    const keys = readModule('../src/lib/query-keys.ts').queryKeys;
    const hooks = readModule('../src/lib/hooks/use-data.ts', name => {
        if (name === '@tanstack/react-query') return { useQuery: options => options, useQueryClient: () => ({ isMutating: () => 0 }) };
        if (name.includes('auth-store')) return { useAuthStore: selector => selector ? selector(auth) : auth };
        if (name.includes('query-keys')) return { queryKeys: keys };
        if (name.includes('api/client')) return { axiosGet: async () => { calls++; if (error) throw error; return { data: { userId: auth.user.id, progress: '25', lessonProgress: [] } }; } };
        return {};
    });
    return { hooks, setAuth: value => { auth = value; }, fail: status => { error = { response: { status } }; }, calls: () => calls };
}
test('progress requires an explicit access decision and an authenticated hydrated account', () => {
    const h = hookHarness();
    assert.equal(h.hooks.useCourseProgress({ courseId: 'module' }).enabled, false);
    assert.equal(h.hooks.useCourseProgress({ courseId: 'module', enabled: false }).enabled, false);
    assert.equal(h.hooks.useCourseProgress({ courseId: 'module', enabled: true }).enabled, true);
    // Current authentication uses HTTP-only cookies, not a JavaScript-readable token.
    h.setAuth({ user: learner, token: null, isHydrated: true });
    assert.equal(h.hooks.useCourseProgress({ courseId: 'module', enabled: true }).enabled, true);
    h.setAuth({ user: null, isHydrated: true });
    assert.equal(h.hooks.useCourseProgress({ courseId: 'module', enabled: true }).enabled, false);
});
test('a revoked-access 403 becomes a locked result; server and network failures remain errors', async () => {
    const h = hookHarness();
    const query = h.hooks.useCourseProgress({ courseId: 'module', enabled: true });
    h.fail(403);
    assert.equal(await query.queryFn(), null);
    assert.equal(query.retry(0, { response: { status: 403 } }), false);
    assert.equal(h.calls(), 1);
    h.fail(500);
    await assert.rejects(query.queryFn());
    assert.equal(query.retry(0, { response: { status: 500 } }), true);
    assert.equal(query.retry(1, { response: { status: 500 } }), false);
});
test('progress caches cannot carry another account or role into the same course', () => {
    const h = hookHarness();
    const first = h.hooks.useCourseProgress({ courseId: 'module', enabled: true }).queryKey;
    h.setAuth({ user: { id: 'another', role: 'LEARNER' }, token: 'test-token', isHydrated: true });
    const second = h.hooks.useCourseProgress({ courseId: 'module', enabled: true }).queryKey;
    assert.notDeepEqual(first, second);
    h.setAuth({ user: { id: 'another', role: 'PLATFORM_ADMIN' }, token: 'test-token', isHydrated: true });
    assert.notDeepEqual(second, h.hooks.useCourseProgress({ courseId: 'module', enabled: true }).queryKey);
});

test('cached playback cannot be reused until current lesson access is revalidated', () => {
    let options;
    let state = { data: { signedUrl: 'test-playback-url' }, isFetching: true, isError: false, isLoading: false, refetch() {} };
    const { useLessonPlaybackUrl } = readModule('../src/features/lessons/hooks/use-lesson-playback.ts', name => {
        if (name === '@tanstack/react-query') return { useQuery: value => { options = value; return state; }, useQueryClient: () => ({ isMutating: () => 0 }) };
        if (name.includes('auth-store')) return { useAuthStore: () => ({ user: learner }) };
        if (name.includes('api/client')) return { apiClient: {} };
        return {};
    });
    assert.equal(useLessonPlaybackUrl('third-video').data, undefined);
    assert.equal(options.staleTime, 0);
    assert.equal(options.refetchOnMount, 'always');
    state = { ...state, isFetching: false, isError: true };
    assert.equal(useLessonPlaybackUrl('third-video').data, undefined);
    state = { ...state, isError: false };
    assert.equal(useLessonPlaybackUrl('third-video').data.signedUrl, 'test-playback-url');
    assert.equal(useLessonPlaybackUrl(null).data, undefined);
    assert.equal(options.enabled, false);
});
