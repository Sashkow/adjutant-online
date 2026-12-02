## Why

Split out of `focus-phrase-set-apart` on 2026-11-25. A communicative focus in a spoken sentence (the example: "The outside data do not prefer either one.", where the listener could not tell where "outside data" began and ended) needs a cue the voice can give. The original design (parts 1-4 of that change: a `[[mark]]`, the sentence rendered in pieces, silences around the focus) was built and tried by ear on 2026-11-25 and does not work for the owner.

## What was tried (owner's verdicts)

- Pauses of 180/140 ms and of 300/220 ms around the focus: audible, but not heard as a focus cue.
- Focus piece 0.75 times slower, no pauses: no.
- Focus piece 1.5 times louder, no pauses: no.
- Slower and louder with 60/40 ms pauses: no.

The code of the pause attempt (`parseFocus`, `joinFocus`, piecewise rendering, tests) is kept as `pause-attempt.patch` in this folder and was removed from `src/`. The patch also holds the temporary tuning variables ADJUTANT_FOCUS_MS, _SLOW and _GAIN.

## Ideas not yet tried

- Pitch contour on the focus (the model gives no control; `scripts/shape-line.py` can shift pitch but is too slow for live speech).
- Putting the focus first or last in the sentence by rewriting it, through the speech skills only, with no speaker change.
- A different voice model or engine that accepts emphasis marks.

## Status

Not started. To be shaped (design, specs, tasks) when taken up.

## Note from the voice-variant ladder, 2026-11-25

The owner took the echo delay of 100 ms (default 70) and asked to remember it "as an emphasis example". An effect-level change on the focus piece (echo delay raised to 100 ms, possibly with the other taken steps) is an idea to try here. Because the effect chain runs on the whole joined audio, it would need the focus piece rendered with its own settings and mixed in.
