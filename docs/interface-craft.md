# Continuum interface craft

The public, learner and teacher interface follows the Apple-inspired visual and interaction guidance in [Emil Kowalski's apple-design](https://github.com/emilkowalski/skills/blob/main/skills/apple-design/SKILL.md). The original photographs, illustrations, capybara, green Photo accent and violet Illustration accent retain Continuum's identity.

`apple-interface.css` is the final shared presentation layer: platform system fonts, size-specific type hierarchy, rem-based spacing, grouped settings, subdued secondary controls, one translucent navigation layer, and clear selection/focus states. Native safe areas and existing keyboard handling stay owned by the native runtime. The 3D renderer, world geometry, learning, translation and billing logic remain in their existing modules.

`tactile-interface.mjs` adds immediate visual feedback on pointer-down and keyboard-down, followed by a critically damped, interruptible spring. Repeated input re-targets the current position and velocity. It neither prevents events nor synthesizes activation; browsers and React retain click, focus and scroll behavior. Movement past 10 CSS pixels, pointer cancellation, focus loss and backgrounding clear the feedback. Reduced motion keeps the pressed-state highlight and skips the spring. Reduced transparency and increased contrast use solid navigation surfaces.

Validation covers real pointer interruption, canceled scrolling presses, keyboard activation, disabled buttons, reduced motion, contrast/transparency preferences, duplicate word tiles and the existing mobile/desktop navigation walkthroughs. A new signed native build is needed for TestFlight; a server deployment alone cannot replace an installed bundle.
