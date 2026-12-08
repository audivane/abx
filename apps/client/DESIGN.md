# Audivane client design

## Design contract

The client uses a guided three-step flow (Setup, Listen and Results) in one centred column. It is a presentation layer over the experiment and preparation packages and must not alter test methodology, scoring, gating, preparation, evidence or export contracts to simplify the interface.

Do not add explanatory copy for self-evident controls, and do not expose internal function names, policy identifiers, hashes or raw JSON as ordinary page text. Do not show greyed-out controls that cannot apply in the current state; either hide them or pair them with a short visible explanation, such as the Setup lock banner or the withheld-audio note in Results.

## Design system

### Themes

The client offers four theme preferences: System, Light, Graphite and Midnight. They are selected from the theme menu in the top bar and stored in `localStorage["audivane.theme"]`. System follows `prefers-color-scheme` and resolves to Light or Midnight. Midnight is the default and matches audivane.app in dark mode: cool charcoal surfaces over the dot grid and faint channel tints, cards with an accent-tinted gradient, paper text and the cobalt blue accent (defined under "Midnight surfaces" in `src/styles.css`). Unknown stored values, including the retired `dark` key, fall back to Midnight without migration. The resolved skin is written to `html[data-theme]` before React paints.

Surface, line, ink and status tokens (`--bg`, `--panel`, `--panel-2`, `--raised`, `--line`, `--line-strong`, `--fg`, `--muted`, `--faint`, `--ok`, `--warn`, `--bad` and their `-soft` tints) match Audivane DSP's skins (`dsp/app/src/styles/tokens.css`). Keep them synchronized by copying values rather than importing across repositories.

Light uses neutral white surfaces shared with the website and Audivane DSP: `--bg #ffffff`, `--panel #ffffff`, `--panel-2 #f6f6f7`, lines `#dcdde1` and `#c4c6cc`, ink `#141417`, muted `#55575d` and neutral shadows.

When hosted on audivane.app, the website header sits above the app and its theme switch replaces the client's theme menu (see the site shell contract at the top of the Shell section in `src/styles.css`).

The accent uses Audivane DSP's blue tokens:

| Skin | `--accent` | `--accent-fg` |
| --- | --- | --- |
| Light | `#2563eb` | `#ffffff` |
| Graphite | `#5b8def` | `#ffffff` |
| Midnight | `#5698ff` | `#0c1018` |

#### Contrast (WCAG 2.2 AA)

Some shared surface tokens fall below WCAG 2.2 AA contrast for small text or control boundaries, so the client defines AA-safe roles for text and interactive borders:

- `--subtle` replaces `--faint` for all text, because Light `--faint` is 3.7 to 4.0:1. `--faint` is reserved for decoration.
- `--accent-text` styles accent-coloured small text (Light `#1d4ed8` at 6.7:1 on `--bg`, Graphite `#7fa6f2`, Midnight `#74aaff`; all at least 4.5:1 across surfaces).
- `--ok-text`, `--warn-text` and `--bad-text` style status labels (Light `#0e6c42`, `#85560f`, `#b4262b`; Graphite bad `#ff8a8d`; Midnight bad `#ff8585`), keeping at least 4.5:1 on panels and soft tints.
- `--control` keeps at least 3:1 contrast on `--panel`, `--panel-2` and `--bg` for inputs, selects, switches, tiles and `ghost` buttons. `--line-strong` (1.6 to 1.7:1) is never the sole boundary of a control.
- `--focus` draws a 2px focus ring in the accent text colour (at least 3:1).
- Graphite `--muted` is `#a3a8b1`, lifted from Audivane DSP's `#9a9fa8` so 12px muted text keeps 4.5:1 contrast on `--raised` menus.
- Filled accent controls use `--accent-fg` ink, giving 5.2:1 in Light, 6.9:1 in Graphite and 6.7:1 in Midnight (dark ink, since white on `#5698ff` is 2.9:1).
- Disabled primary buttons switch to neutral `--panel-2` fills with `--subtle` text instead of a faded accent.

### Typography

Body text uses 15px variable Geist (weights 400 to 600). Display elements (the large A/B/X letters, trial heading, Results verdict, large statistical values and the "ABX" product mark) use Geist 600 rather than a serif. Section and card headings use normal-case 15px Geist 600 in `--fg`, never uppercase or letter-spaced. Audivane Mono Latin 500 (derived from IBM Plex Mono) styles numbers, times, measurements and keyboard hints.

Both fonts are self-hosted Latin subsets in `src/assets/fonts`; nothing is fetched at runtime. `npm run check:fonts` checks them against `third_party/fonts.json` (see [font licensing](../../docs/font-licensing.md)). Glyphs outside the Latin subsets (`α`, `✓`, `✗`) fall back to system fonts.

### Copy and decoration

Separate list items with commas or words rather than middots. Arrows appear only between codec chain stages to indicate processing order, never on buttons or links. Avoid status dots, coloured left borders, badges, glows, gradients on ordinary cards (other than Midnight's shared card surface) and scroll-triggered animations. Write notices as full sentences.

### Layout and components

- The main column width is `min(1180px, 100% − 2 × gutter)`, with a 32px gutter on desktop, 24px at 1000px and below, and 16px at 720px and below.
- Cards use `--panel` with a 1px `--line` border, 14px corner radius and 20 to 22px padding. Card titles are normal-case 15px headings with an optional right-aligned metadata line.
- Button variants are `primary` (accent fill), `ghost` (bordered with `--control`), `quiet` (text-only) and `small` (compact). The circular transport button and A/B/X tiles switch to the accent fill when selected.
- Disclosures (`details.card.disclosure`) show a summary line with current choices and a triangle indicator.

## Page hierarchy

### Top bar

The left side holds the brand mark, "Audivane" and "ABX" in accent sans; on audivane.app the brand links home. The centre holds the three-step stepper for Setup, Listen and Results. Each step is a button with a `data-state` attribute:

- `current` sets `aria-current="step"`, `done` shows a checkmark, `available` can be clicked, and `locked` sets `aria-disabled="true"` with a description explaining why the step is unavailable.
- Setup is always reachable and switches to `done` while a test holds the setup.
- Listen opens once preparation is running, staged, terminal or needs retry, and switches to `done` when the run becomes terminal.
- Results opens once prepared audio or a run exists, and stays reachable during an active run for redacted exports and run controls.

The right side displays "Local, nothing uploaded" as plain muted text (shortened and then hidden on narrow viewports), the theme menu (hidden when the website header is active) and the About and diagnostics dialog button. The dialog holds runtime info, the source-offer link and runtime capabilities (codecs and limits). Nothing is pinned to the bottom of the viewport; an in-flow footer at the bottom of the column links "Source code (AGPL-3.0)".

### Session strip

The session strip appears below the top bar whenever a test is preparing or active in any view. It displays the source file name, Side A and Side B chains, the plan summary and the output device, followed by the current state: "Locked during the test" with End test while running, "Preparing, setup locked" while preparing, or the lifecycle status with View results when terminal on Setup. The strip stays on one row down to 720px by dropping plan and output details first. On narrow screens it wraps onto separate lines for the file, the chains and the End test row, reserving height so the player does not shift when preparation finishes.

### Setup

Setup uses a two-column grid (main column plus a 340px side column) that stacks into one column below 1000px.

- The Source card shows the selected file name, extension format, file size and, once prepared, the delivered sample rate, channels and duration alongside a Replace control. When no file is chosen, it shows a drop zone linked to the visually hidden but focusable file input (`#source-file`, labelled "Audio file"). A "Formats and limits" disclosure contains: "WAV, FLAC, MP3, AAC, M4A, Ogg and Opus."
- "What are you comparing?" places Side A and Side B in two columns separated by a hairline rule, with a large side letter, chain summary, codec and bitrate selectors per stage and "+ Add stage" up to the advertised stage limit (hidden once reached).
- "Advanced processing and diagnostics" starts collapsed with a summary of the current rate and preparation policy. Expanding it exposes sample-rate and manual policy selectors, diagnostic artifact preparation, Cancel (only while preparing) and Reset (only when resettable state exists).
- The side column holds the Test plan card (summary, readiness check switch with an About popover, expanded Edit plan disclosure, validation messages and Apply plan when a run is configured), Output device (selector, Refresh, browser chooser when supported and Routing details), and Prepare test with its status note or block reason.
- Shared test links (such as `#a=opus-128&b=aac-256&trials=16&labels=blind`) populate the source-free setup on load, show a summary banner (including the sharer's file name when supplied, any unavailable codecs and a Clear button) and clear the URL fragment. Nothing prepares or plays until the listener chooses a file and presses Prepare test. "Copy test link" sits below Prepare test, and Results offers "Share this test".
- While an active test holds the setup, a lock banner explains the lock, controls remain visible but disabled, and Replace is replaced by "Locked during the test".

### Listen

The Listen view is capped at 900px wide.

- The header shows "Trial N of M" with a reserved slot for single-trial Correct/Incorrect feedback, a one-line status line for readiness checks or preparation progress, "K of M answered" and either a segmented progress bar (marking answered, current and pending trials without revealing correctness) or a continuous bar above 40 trials. Segments fit on a single row inside a 420px slot. Cancel preparation replaces the trial count while preparing, and vertical heights are reserved so the stage does not jump between preparation and trial 1.
- Below the header sit the stage status line, the transport card (circular play/pause button, scrubber, elapsed and total times, loop toggle and loop range), three A/B/X selector tiles with key hints and a Playing or Selected indicator on the active tile, and the "Is X A or B?" answer buttons. Next trial appears only when advancing is required.
- Keyboard hints and a collapsed Session details disclosure (plan, labels, readiness, gates, output and lifecycle) sit below the controls.
- Once a run reaches a terminal state, the player is replaced by the final score, per-trial checkmark and cross indicators and a View results button.
- When no test is prepared, Listen displays an empty state ("Prepare a test first" with Back to Setup) rather than a disabled player. Cancelled or failed preparation uses the same empty state with its own heading and Retry prepare test.

During a run, feedback is limited to the single-trial Correct/Incorrect indicator after each answer. Cumulative per-trial markers appear only after the run ends.

### Keyboard shortcuts

In Listen, `Space` toggles play and pause, `A`, `B` and `X` select playback sources, and `1` and `2` answer "X is A" or "X is B". Each shortcut fires only when the matching on-screen control is enabled and invokes the same controller action. Shortcuts never fire inside inputs, selects, textareas or editable regions, with Ctrl, Meta or Alt held, on key repeat, while a dialog is open, inside menus (`data-no-shortcuts`) or outside the Listen view. Pressing `Space` while focused on a button, link, summary, checkbox or slider keeps native activation. Shortcuts never reveal information absent from the screen.

A "Keyboard shortcuts" checkbox below the Listen controls turns all single-key shortcuts off (WCAG 2.1.4). The preference persists per device in `localStorage["audivane.shortcuts"]`, and key hints on tiles, answer buttons and the hint row are hidden while disabled.

### Results

- Results opens with a status kicker (lifecycle state and trial count), the verdict heading from `resultHeading`, and a plain-language explanation from `listening/explanation.ts` based on the exact one-sided p-value and alpha. A non-significant result never claims the sides are identical, a significant result states that it is evidence from this run rather than certification, and active, ended-early, void or failed-check runs draw no verdict.
- The kicker always pairs text with colour to distinguish completed runs, early-ended runs (`--warn-text`), void or failed-check runs (`--bad-text`) and in-progress runs (`--muted`).
- Below the summary sit the per-trial markers (terminal runs only), the statistics card (Correct, Accuracy, one-sided p-value and 95% confidence interval), the preparation disclosure and any gate reasons.
- "Listen to each side" presents A and B cards showing the side letter, codec chain, delivered format, a labelled audio player (playing one side at a time) and WAV download buttons. During an active run, both players and downloads are withheld with an explanatory note. Measurements (loudness A and B, loudness difference, peak A and B, timing difference and null depth) and diagnostic canary files sit below the cards.
- A Test details disclosure sits above the run actions: Download results (primary), Run again with the same setup, New test and, when no run holds the audio, Clear prepared audio.
- When prepared audio exists without an active run, Results states this and offers Prepare test.

## Responsive behavior

The layout supports desktop widths from 800px to 1440px and phone widths down to 320px without horizontal overflow. At 720px and below, the stepper moves to its own row, Side A/B and Results cards stack vertically, A/B/X tiles shrink and answer buttons remain side by side. Disclosures expand in normal document flow without layout animation or automatic scrolling.

## Behavior and accessibility

Prepare test runs aligned preparation, exact-pair binding and paused staging; it never autoplays. Resetting a run clears the previous session and stages trial 1 paused in one step. The readiness check defaults to off. Trial 1 selects X by default. Between trials, playback of the previous trial may continue while no new label is selected; answers stay disabled until the new trial is ready and selected, while Pause remains available.

Use semantic headings, native HTML controls, accessible names, visible keyboard focus, polite live announcements for answer and stage updates, and `role="alert"` for actionable errors. Colour is always paired with text. Preserve stable control IDs (`source-file`, `codec-a`, `bitrate-b-2`, `plan-trials`, `canary-enabled`, `rate-mode`, `preparation-policy`) and section IDs (`#setup-view`, `#listen-view`, `#evidence-view`). Respect `prefers-reduced-motion`.

## Component ownership

- `App.tsx` owns workflow orchestration, Setup/Listen/Results composition, stepper state and session strip inputs.
- `workspace/TopBar.tsx` renders the brand, stepper, local-processing note, theme menu and About and diagnostics dialog.
- `workspace/ThemeSwitcher.tsx` manages theme preferences, OS resolution and the theme menu.
- `workspace/SessionStrip.tsx` displays the locked setup and End test action.
- `workspace/OutputDevicePanel.tsx` handles output device selection and routing details.
- `setup/SourceCard.tsx`, `setup/StageEditor.tsx` and `setup/PlanCard.tsx` render the Setup cards.
- `listening/ListeningSection.tsx` renders the Listen header, transport, A/B/X tiles, answer buttons, completion view and empty state.
- `listening/shortcuts.ts` handles shortcut resolution and the window key listener.
- `listening/useRunTally.ts` and `listening/TrialTally.tsx` render per-trial indicators.
- `listening/RunRecord.tsx` and `listening/explanation.ts` render the verdict, explanation, statistics and Test details.
- `listening/RunActions.tsx` renders the Results action buttons.
- `share/ShareDialog.tsx`, `share/qr.ts` and `share/summary.ts` render the share dialog (link, QR code with brand mark, PNG/SVG export) and setup summary; the URL format lives in `@codec-abx/contracts` (`shared-test.ts`).
- `evidence/AudioComparison.tsx` renders labelled A/B players, WAV downloads, measurements and diagnostic files.
- `styles.css` defines tokens, layout, components and responsive rules.

Limit component props to values that are actually used, and remove styles or helpers once their last caller is removed.

## Verification

Tests follow the current interface rather than requiring removed copy or panels. Verify numerical provenance and detailed reports through diagnostics downloads, and verify run records through listening exports. `tests/ui/run-actions.ts` reaches run management through Results. Keep coverage for the theme set, keyboard shortcuts, labelled A/B players, the locked Listen step and its empty state, paused staging, answer feedback, completion and 320px/800px widths.
