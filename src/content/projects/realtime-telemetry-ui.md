---
title: "PulseGrid: High-Density Telemetry Viewer"
year: "2025"
date: 2025-11-18
role: "Frontend & Protocol"
summary: "A browser-based observability console rendering 60fps WebSocket metric streams on HTML5 Canvas without DOM bloat."
tags: ["typescript", "canvas", "websockets", "ui"]
featured: false
liveUrl: "https://example.dev/pulsegrid"
repoUrl: "https://github.com/example/pulsegrid"
---

## Overview

Traditional dashboard libraries struggle when displaying dozens of live 100 ms metric streams simultaneously. PulseGrid replaces SVG chart nodes with a custom 2D Canvas renderer and ring-buffer state store.

## Engineering Details

- **Ring Buffers**: Pre-allocated `Float64Array` buffers prevent garbage-collection pauses during continuous streaming.
- **Binary Framing**: Metrics arrive over WebSockets as packed binary frames, cutting payload overhead by 68% compared to JSON.
- **Keyboard Navigation**: Full vim-style pane switching, scrub cursor, and time-window zooming without touching the mouse.
