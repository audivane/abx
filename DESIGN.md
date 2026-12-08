# Interface design

Audivane ABX is a local audio comparison workbench. Choosing a source, configuring Sides A and B, and running a listening test form the primary flow.

- Organize the interface into three steps (Setup, Listen and Results) controlled by a top stepper in a single centred column. A session strip shows the locked setup during and after a run instead of using a permanent sidebar.
- Make **Prepare test** verify and stage trial 1 paused; playback starts only when the listener presses **Play**.
- Keep measurements and exports in Results, and keep runtime capabilities in the About and diagnostics dialog. Keep actionable errors, ambiguity and active session locks visible.
- Provide persisted System, Light, Graphite and Midnight themes that share Audivane DSP's colour palette and blue accent. Use self-hosted Geist for interface text and display headings, and Audivane Mono Latin (derived from IBM Plex Mono) for numbers, times and keyboard hints.
- Avoid showing greyed-out controls that cannot apply to the current state; hide them or display a short explanation beside them.
- Maintain accessible names, WCAG 2.2 AA contrast, visible focus indicators, keyboard operation and reduced-motion support.

Scientific wording keeps preparation validity separate from audibility, and visibly distinguishes completed, early-ended, sealed and void runs. See [scientific policy](docs/methodology.md) for behavioral rules and [the client design specification](apps/client/DESIGN.md) for layout and token details.
