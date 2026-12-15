---
name: canvas-ui-effects
description: Assess Canvas UI WebGL/WebGPU effects as progressive enhancements.
---

Source: https://github.com/DavidHDev/canvas-ui

Treat canvas, fluid simulation, shader, WebGL, and WebGPU effects as optional enhancements behind usable HTML controls and content.

**Commercial-use gate:** the repository README identifies MIT + Commons Clause licensing. Do not copy or ship source in Corleon's commercial product until legal review confirms the intended use or a separate commercial grant is obtained.

Any approved implementation must include feature detection, static/DOM fallback, reduced-motion support, visibility-aware rendering, cleanup on unmount, bounded GPU/CPU use, context-loss handling, and mobile performance checks. Canvas must never be the only way to access important information or actions.
