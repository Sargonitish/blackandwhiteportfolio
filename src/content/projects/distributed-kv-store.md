---
title: "RaftKV: Embedded Distributed Key-Value Store"
year: "2026"
date: 2026-08-14
role: "Lead Author"
summary: "A linearizable key-value engine in Go implementing Raft consensus, log compaction, and zero-copy WAL snapshots."
tags: ["go", "distributed-systems", "raft", "storage"]
featured: true
repoUrl: "https://github.com/example/raftkv"
---

## Overview

RaftKV is a compact, embeddable key-value store designed for services that need strong consistency without operating an external coordination cluster. Each node persists state to a write-ahead log (WAL) with CRC32 framing and periodic snapshot compaction.

## Architecture

1. **Consensus Layer**: Implements leader election, pre-vote extensions to avoid disruptive rejoins, and pipelined `AppendEntries` RPCs.
2. **Storage Engine**: Uses an in-memory B-tree index backed by an append-only segment file for predictable tail latency.
3. **Read Path**: Supports linearizable reads via `ReadIndex` heartbeats, avoiding disk writes on read-heavy workloads.

## Benchmarks

Tested across a 3-node local cluster with 256-byte payloads:

| Operation | Throughput | p99 Latency |
| --- | --- | --- |
| Sequential Write | 48,200 ops/s | 2.4 ms |
| Linearizable Read | 112,000 ops/s | 0.9 ms |
| Snapshot Recovery (1M keys) | 1.8 s | N/A |

## Key Takeaways

Separating transport framing from the state machine made deterministic simulation testing straightforward. Every network partition scenario in the test suite runs in-memory in under four seconds.
