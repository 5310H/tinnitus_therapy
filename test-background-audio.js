const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('soundtherapy.html', 'utf8');

function extractFunction(source, name) {
    const start = source.indexOf(`function ${name}(`);
    assert.notStrictEqual(start, -1, `Could not find ${name}()`);
    const open = source.indexOf('{', start);
    let depth = 0;
    for (let i = open; i < source.length; i++) {
        if (source[i] === '{') depth++;
        if (source[i] === '}') {
            depth--;
            if (depth === 0) return source.slice(start, i + 1);
        }
    }
    throw new Error(`Could not parse ${name}()`);
}

let now = 1_000_000;
let intervalId = 0;
const clearedIntervals = [];
const audioEvents = [];
const timerDisplay = { innerText: '' };
const elements = {
    timer: { value: '2' },
    sleepMode: { checked: true },
    timerDisplay,
    volume: { value: '30' }
};
const gain = {
    value: 0.3,
    cancelScheduledValues: time => audioEvents.push(['cancel', time]),
    setValueAtTime: (value, time) => audioEvents.push(['set', value, time]),
    linearRampToValueAtTime: (value, time) => audioEvents.push(['ramp', value, time])
};
const context = {
    Date: { now: () => now },
    Math,
    parseInt,
    document: { getElementById: id => elements[id] },
    audioCtx: { currentTime: 10 },
    gainNode: { gain },
    mediaSessionMuted: false,
    timerEndAt: 0,
    timerDurationMinutes: 0,
    timerSleepFadeActive: false,
    timerInterval: null,
    setInterval: () => ++intervalId,
    clearInterval: id => clearedIntervals.push(id),
    scheduleSleepFade: null,
    updateTimerFromClock: null,
    logUsageMinutes: value => { context.loggedMinutes = value; },
    stopAll: () => { context.stopped = true; },
    refreshUsageUI: () => { context.refreshed = true; }
};
vm.createContext(context);
const functions = ['startTimer', 'scheduleSleepFade', 'updateTimerFromClock'].map(name => extractFunction(html, name));
vm.runInContext(`${functions.join('\n')}\nthis.startTimer = startTimer; this.scheduleSleepFade = scheduleSleepFade; this.updateTimerFromClock = updateTimerFromClock;`, context);

context.startTimer();
assert.strictEqual(context.timerEndAt, now + 120_000, 'Timer should use an absolute end timestamp');
assert.strictEqual(context.timerDurationMinutes, 2);
assert.ok(audioEvents.some(event => event[0] === 'ramp' && event[1] === 0 && event[2] === 130), 'Sleep fade should be scheduled to reach silence at the end');

now += 30_000;
context.updateTimerFromClock();
assert.strictEqual(timerDisplay.innerText, 'Time left: 1:30', 'Display should derive remaining time from the wall clock');

// Simulate a throttled background tab that does not run its interval until after the deadline.
now += 100_000;
context.updateTimerFromClock();
assert.strictEqual(timerDisplay.innerText, 'Complete');
assert.strictEqual(context.loggedMinutes, 2);
assert.strictEqual(context.stopped, true);
assert.strictEqual(context.refreshed, true);
assert.ok(clearedIntervals.length > 0, 'Completed timer should clear its interval');

console.log('✅ Sound therapy deadline, sleep fade, and delayed wake completion passed.');

const soundResume = extractFunction(html, 'resumeSoundAudio');
let soundTimerUpdates = 0;
let soundStateUpdates = 0;
const soundAudioContext = {
    state: 'suspended',
    resumeCalls: 0,
    async resume() { this.resumeCalls++; this.state = 'running'; }
};
const soundResumeContext = {
    document: { hidden: false },
    audioCtx: soundAudioContext,
    noiseSource: {},
    ambientSource: null,
    updateTimerFromClock: () => { soundTimerUpdates++; },
    handleSoundAudioStateChange: () => { soundStateUpdates++; },
    console
};
vm.createContext(soundResumeContext);
vm.runInContext(`${soundResume}\nthis.resumeSoundAudio = resumeSoundAudio;`, soundResumeContext);

const navSource = fs.readFileSync('nav.js', 'utf8');
const timerStart = navSource.indexOf('window.startWallClockTherapyTimer = function (');
assert.notStrictEqual(timerStart, -1, 'Could not find shared wall-clock timer');
const timerBodyStart = navSource.indexOf('\n    const duration', timerStart);
const timerOpen = navSource.lastIndexOf('{', timerBodyStart);
assert.notStrictEqual(timerBodyStart, -1, 'Could not locate the shared timer body');
let timerDepth = 0;
let timerEnd = -1;
for (let i = timerOpen; i < navSource.length; i++) {
    if (navSource[i] === '{') timerDepth++;
    if (navSource[i] === '}') {
        timerDepth--;
        if (timerDepth === 0) { timerEnd = i + 1; break; }
    }
}
assert.notStrictEqual(timerEnd, -1, 'Could not extract shared wall-clock timer');

let sharedNow = 5_000_000;
let intervalCallback;
let intervalCleared = false;
const sharedAudioEvents = [];
const visibilityListeners = new Set();
const contextListeners = new Set();
const sharedGain = {
    value: 0.4,
    cancelScheduledValues: time => sharedAudioEvents.push(['cancel', time]),
    setValueAtTime: (value, time) => sharedAudioEvents.push(['set', value, time]),
    linearRampToValueAtTime: (value, time) => sharedAudioEvents.push(['ramp', value, time])
};
const sharedAudioContext = {
    state: 'running',
    currentTime: 20,
    addEventListener: (name, callback) => { if (name === 'statechange') contextListeners.add(callback); },
    removeEventListener: (name, callback) => { if (name === 'statechange') contextListeners.delete(callback); }
};
const sharedContext = {
    Date: { now: () => sharedNow },
    Math,
    document: {
        hidden: false,
        addEventListener: (name, callback) => { if (name === 'visibilitychange') visibilityListeners.add(callback); },
        removeEventListener: (name, callback) => { if (name === 'visibilitychange') visibilityListeners.delete(callback); }
    },
    setInterval: callback => { intervalCallback = callback; return 1; },
    clearInterval: () => { intervalCleared = true; },
    sharedAudioContext,
    sharedGain
};
sharedContext.window = sharedContext;
vm.createContext(sharedContext);
vm.runInContext(navSource.slice(timerStart, timerEnd) + ';', sharedContext);

const ticks = [];
let sharedTimerCompleted = false;
sharedContext.startWallClockTherapyTimer(60, {
    getAudioContext: () => sharedAudioContext,
    getGainParams: () => [sharedGain],
    onTick: value => ticks.push(value),
    onComplete: () => { sharedTimerCompleted = true; }
});
assert.strictEqual(ticks.at(-1), 60);
assert.ok(sharedAudioEvents.some(event => event[0] === 'ramp' && event[1] === 0 && event[2] === 80), 'Therapy gain should be scheduled to fade to silence at the wall-clock deadline');
sharedNow += 17_000;
intervalCallback();
assert.strictEqual(ticks.at(-1), 43);
sharedNow += 45_000;
for (const listener of [...visibilityListeners]) listener();
assert.strictEqual(ticks.at(-1), 0, 'Foregrounding should update a throttled timer immediately');
assert.strictEqual(sharedTimerCompleted, true);
assert.strictEqual(intervalCleared, true);
assert.strictEqual(visibilityListeners.size, 0);
assert.strictEqual(contextListeners.size, 0);
console.log('✅ Shared therapy timer catches up after background throttling.');

const sessionStart = navSource.indexOf('window.installTherapyMediaSession = function (options) {');
assert.notStrictEqual(sessionStart, -1, 'Could not find shared media-session helper');
const sessionOpen = navSource.indexOf('{', sessionStart);
let sessionDepth = 0;
let sessionEnd = -1;
for (let i = sessionOpen; i < navSource.length; i++) {
    if (navSource[i] === '{') sessionDepth++;
    if (navSource[i] === '}') {
        sessionDepth--;
        if (sessionDepth === 0) { sessionEnd = i + 1; break; }
    }
}
assert.notStrictEqual(sessionEnd, -1, 'Could not extract shared media-session helper');

(async () => {
    soundResumeContext.resumeSoundAudio();
    await new Promise(resolve => setImmediate(resolve));
    assert.strictEqual(soundAudioContext.state, 'running', 'Sound Therapy should resume active noise after focus returns');
    assert.strictEqual(soundTimerUpdates, 1, 'Focus recovery should refresh the wall-clock timer');
    assert.strictEqual(soundStateUpdates, 1, 'Sound Therapy should refresh media state after resuming');
    soundAudioContext.state = 'suspended';
    soundResumeContext.noiseSource = null;
    soundResumeContext.resumeSoundAudio();
    assert.strictEqual(soundAudioContext.state, 'suspended', 'Inactive Sound Therapy should not resume audio');
    assert.strictEqual(soundAudioContext.resumeCalls, 1);
    soundResumeContext.document.hidden = true;
    soundResumeContext.noiseSource = {};
    soundResumeContext.resumeSoundAudio();
    assert.strictEqual(soundAudioContext.state, 'suspended', 'Hidden Sound Therapy should not resume audio');
    assert.strictEqual(soundTimerUpdates, 2, 'Hidden pages should not update the foreground timer');
    console.log('✅ Sound Therapy resumes active noise on focus/page restore.');

    const actions = {};
    const session = { metadata: null, playbackState: 'none', setActionHandler: (name, handler) => { actions[name] = handler; } };
    const listeners = new Set();
    const mediaParam = { value: 0.35, setTargetAtTime(value) { this.value = value; } };
    const mediaContext = {
        state: 'running',
        currentTime: 0,
        resumeCalls: 0,
        addEventListener() {},
        removeEventListener() {},
        async resume() { this.resumeCalls++; this.state = 'running'; }
    };
    const windowListeners = new Map();
    const mediaDocument = {
        title: 'Test Therapy',
        baseURI: 'https://example.test/therapy/',
        hidden: false,
        addEventListener: (name, listener) => { if (name === 'visibilitychange') listeners.add(listener); }
    };
    const mediaContextVm = {
        window: null,
        addEventListener: (name, listener) => windowListeners.set(name, listener),
        navigator: { mediaSession: session },
        document: mediaDocument,
        URL,
        console,
        MediaMetadata: class { constructor(data) { Object.assign(this, data); } }
    };
    mediaContextVm.window = mediaContextVm;
    vm.createContext(mediaContextVm);
    vm.runInContext(navSource.slice(sessionStart, sessionEnd) + ';', mediaContextVm);

    let active = true;
    let stopped = false;
    const mediaController = mediaContextVm.installTherapyMediaSession({
        title: 'Test Therapy',
        getContext: () => mediaContext,
        isActive: () => active,
        getGainParam: () => mediaParam,
        stop: () => { stopped = true; active = false; }
    });
    mediaController.refresh();
    assert.strictEqual(session.playbackState, 'playing');
    assert.strictEqual(session.metadata.title, 'Test Therapy');
    actions.pause();
    assert.strictEqual(mediaParam.value, 0);
    assert.strictEqual(session.playbackState, 'paused');
    await actions.play();
    assert.strictEqual(mediaParam.value, 0.35);
    assert.strictEqual(session.playbackState, 'playing');
    mediaContext.state = 'suspended';
    windowListeners.get('focus')();
    await Promise.resolve();
    assert.strictEqual(mediaContext.resumeCalls, 1, 'Returning focus should resume active therapy audio');
    assert.strictEqual(mediaContext.state, 'running');
    mediaContext.state = 'suspended';
    windowListeners.get('pageshow')();
    await Promise.resolve();
    assert.strictEqual(mediaContext.resumeCalls, 2, 'Restoring a page should resume active therapy audio');
    assert.strictEqual(mediaContext.state, 'running');
    actions.stop();
    mediaContext.state = 'suspended';
    windowListeners.get('focus')();
    assert.strictEqual(mediaContext.resumeCalls, 2, 'Focus should not resume audio after therapy stops');
    assert.strictEqual(stopped, true);
    assert.strictEqual(session.playbackState, 'none');
    assert.strictEqual(session.metadata, null);
    console.log('✅ Shared media-session Play/Pause/Stop handling passed.');

    const hiddenStart = navSource.indexOf('window.stopInteractiveAudioWhenHidden = function (stopPlayback) {');
    assert.notStrictEqual(hiddenStart, -1, 'Could not find interactive-tool visibility helper');
    const hiddenOpen = navSource.indexOf('{', hiddenStart);
    let hiddenDepth = 0;
    let hiddenEnd = -1;
    for (let i = hiddenOpen; i < navSource.length; i++) {
        if (navSource[i] === '{') hiddenDepth++;
        if (navSource[i] === '}') {
            hiddenDepth--;
            if (hiddenDepth === 0) { hiddenEnd = i + 1; break; }
        }
    }
    assert.notStrictEqual(hiddenEnd, -1, 'Could not extract interactive-tool visibility helper');
    const visibilityHandlers = new Map();
    const windowHandlers = new Map();
    const hiddenVm = {
        window: null,
        document: {
            hidden: false,
            addEventListener: (name, handler) => visibilityHandlers.set(name, handler),
            removeEventListener: name => visibilityHandlers.delete(name)
        }
    };
    hiddenVm.window = hiddenVm;
    hiddenVm.addEventListener = (name, handler) => windowHandlers.set(name, handler);
    hiddenVm.removeEventListener = name => windowHandlers.delete(name);
    vm.createContext(hiddenVm);
    vm.runInContext(navSource.slice(hiddenStart, hiddenEnd) + ';', hiddenVm);
    let stops = 0;
    hiddenVm.stopInteractiveAudioWhenHidden(() => { stops++; });
    visibilityHandlers.get('visibilitychange')();
    assert.strictEqual(stops, 0, 'Visible tools should remain active');
    hiddenVm.document.hidden = true;
    visibilityHandlers.get('visibilitychange')();
    windowHandlers.get('pagehide')();
    assert.strictEqual(stops, 2, 'Hidden and departing tool pages should stop interactive audio');
    console.log('✅ Interactive-tool hidden/pagehide audio stop handling passed.');
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
