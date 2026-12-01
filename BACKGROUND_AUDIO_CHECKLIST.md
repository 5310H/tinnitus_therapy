# Background Audio Rollout Checklist

Use this checklist once per therapy page. Mark implementation items complete only after the page code is updated, and mark platform checks complete only after testing on that device/browser.

## Repeatable review

- [ ] Identify the page's audio sources, audio context, and start/stop controls.
- [ ] Confirm active audio stays connected when the page becomes hidden; keep visualizers out of the audio path.
- [ ] Resume a suspended audio context when the page returns to the foreground, while playback is still selected.
- [ ] Add Media Session title/artwork and supported Play, Pause, and Stop actions; keep session state in sync with playback.
- [ ] Ensure stop/reset/therapy completion clears media metadata and stops the playback source.
- [ ] Check timers, fades, and other playback behavior that depends on throttled background page timers.
- [ ] Verify background tab playback in a desktop browser.
- [ ] Verify screen lock and headset/lock-screen controls on Android.
- [ ] Verify screen lock and controls on iOS Safari.
- [ ] Record browser/device-specific limits or failures before applying this pattern to the next page.

## Broadband Sound Therapy (`soundtherapy.html`)

- [x] Identify the page's audio sources, audio context, and start/stop controls.
- [x] Keep the audio graph independent of the page visualizer and leave it connected while hidden.
- [x] Resume a suspended audio context when the page returns to the foreground, while noise or an ambient sample is active.
- [x] Add Media Session title/artwork and Play, Pause (mute), and Stop actions where supported.
- [x] Update media playback state as the audio context changes and clear metadata when noise or ambient playback stops.
- [x] Clear playback and metadata on Stop, reset, and timer completion.
- [x] Check the therapy timer and sleep fade under simulated background timer throttling (absolute deadline, scheduled fade, and delayed wake completion covered by `test-background-audio.js`).
- [ ] Verify background tab playback in a desktop browser.
- [ ] Verify screen lock and headset/lock-screen controls on Android.
- [ ] Verify screen lock and controls on iOS Safari.

## Binaural Beat Entrainment (`binaural.html`)

- [x] Keep the oscillator graph active when hidden and resume its context on return.
- [x] Add Media Session metadata and Play, Pause (mute), and Stop controls.
- [x] Clear the session when therapy stops.
- [ ] Verify background tab playback on desktop and screen lock on Android/iOS.

## Acoustic CR Neuromodulation (`cr.html`)

- [x] Keep tone and noise output connected when hidden and resume its context on return.
- [x] Add Media Session controls that mute both the tone and noise paths.
- [x] Use a wall-clock timer and schedule the master outputs to fade to silence at the deadline.
- [x] Extend the tone scheduler look-ahead for background timer throttling.
- [ ] Verify background tab playback on desktop and screen lock on Android/iOS.

## Decorrelated Noise Therapy (`decorrelated.html`)

- [x] Keep the audio graph active when hidden and resume its context on return.
- [x] Add Media Session metadata and Play, Pause (mute), and Stop controls.
- [x] Use a wall-clock timer and schedule output silence at the deadline.
- [ ] Verify background tab playback on desktop and screen lock on Android/iOS.

## Lenire-style Dual-Stimulus (`lenire.html`)

- [x] Keep the audio graph active when hidden and resume its context on return.
- [x] Add Media Session metadata and Play, Pause (mute), and Stop controls.
- [x] Use a wall-clock session timer and schedule output silence at the deadline.
- [x] Extend the chime scheduler look-ahead for background timer throttling.
- [ ] Verify background tab playback on desktop and screen lock on Android/iOS.

## Notch Therapy (`notch.html`)

- [x] Keep the audio graph active when hidden and resume its context on return.
- [x] Add Media Session metadata and Play, Pause (mute), and Stop controls.
- [x] Use a wall-clock timer and schedule output silence at the deadline.
- [ ] Verify background tab playback on desktop and screen lock on Android/iOS.

## CBT PMR Sequence (`cbt.html`)

- [x] Schedule PMR audio cues on the Web Audio clock so page timer throttling does not delay the cues.
- [x] Use absolute step deadlines and catch up the instructions when the page returns.
- [x] Add Media Session metadata and Play, Pause (mute), and Stop controls for the cue sequence.
- [ ] Verify background cue playback on desktop and screen lock on Android/iOS.

## Support Tools

These tools rely on the user seeing the stimulus and recording a response. Their active tones stop when the page is hidden instead of continuing unattended.

- [x] Notch Finder, Two-Tone Comparison, Frequency Sweep, TMC, and Loudness Growth stop their audio on hide/page exit.
- [x] Hearing Range Test stops its active tone on hide/page exit.
- [x] RI test aborts and resets masking/measurement when hidden, so a delayed background timer cannot extend masking.
- [x] Audiogram reviewed; it has no active audio output.
- [ ] Verify these stop behaviors in desktop and mobile browsers.

## Suite Tools

- [x] Audio Meter and Spectrogram stop the microphone stream and close their audio contexts on hide/page exit.
- [x] System Validation stops its continuous phase calibration tone on hide/page exit.
- [x] Remaining suite tools reviewed; they do not produce continuous audio that should continue in the background.
- [ ] Verify microphone and phase-tone shutdown on desktop and mobile browsers.
