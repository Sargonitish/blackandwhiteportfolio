---
title: "Sift: Local Semantic Code Search CLI"
year: "2026"
date: 2026-05-02
role: "Creator"
summary: "A single-binary Rust CLI that indexes repositories with tree-sitter and hybrid BM25 + quantized vector scoring."
tags: ["rust", "cli", "search", "tree-sitter"]
featured: false
repoUrl: "https://github.com/example/sift"
---

## Problem

Searching unfamiliar codebases with literal regex falls short when symbol names differ from domain concepts. Cloud-hosted code search tools solve this, but introduce latency and privacy trade-offs.

## Solution

Sift parses source files locally using `tree-sitter` to extract function, struct, and module boundaries rather than naive fixed-size line chunks. It combines:

- **Exact & fuzzy BM25** over identifiers and comments
- **Int8-quantized embeddings** stored in a memory-mapped index
- **Reciprocal Rank Fusion** to merge lexical and semantic results in under 25 ms

## Usage

```bash
sift index .
sift query "retry backoff on connection reset"
```

The resulting index occupies roughly 12% of the raw repository size and updates incrementally via file modification timestamps.
