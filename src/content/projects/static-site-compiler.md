---
title: "Monolith: Zero-Config Static Site Compiler"
year: "2025"
date: 2025-07-09
role: "Author"
summary: "A minimal Markdown-to-HTML compiler with content hashing, RSS generation, and sub-second incremental rebuilds."
tags: ["typescript", "compiler", "markdown", "web"]
featured: false
repoUrl: "https://github.com/example/monolith"
---

## Motivation

Built as an exercise in keeping static publishing pipelines small, inspectable, and free of complex plugin graphs.

## Features

- **Incremental Graph**: Tracks template-to-content dependencies so editing one post rebuilds only that route and its index.
- **Strict Typography**: Automatically normalizes code blocks, lazy-loads images, and generates clean semantic HTML.
- **Zero Runtime JS**: Outputs pure HTML and CSS unless a page explicitly opts into an interactive island.
