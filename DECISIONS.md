# Architectural Decisions

This document records key design decisions made during the development of **StateSync Dashboard**.

## 1. Monorepo & Shared Core
- **Decision**: Use npm workspaces with `packages/shared`, `apps/server`, and `apps/web`.
- **Rationale**: Both client and server must run the exact same `reduce()` and HLC logic for deterministic state reconstruction and conflict detection.

## 2. Hybrid Logical Clock (HLC)
- **Decision**: Represent HLC as `{ wallTime: number, counter: number, deviceId: string }` (serialized as `wallTime:counter:deviceId` for string comparison/keys when needed).
- **Rationale**: Wall clocks drift across devices. HLC guarantees causal ordering and total deterministic tie-breaking via `deviceId`.

## 3. Event Sourcing & Snapshots
- **Decision**: Store immutable events in IndexedDB (client) and SQLite (server), snapshotting every 50 events.
- **Rationale**: Ensures zero data loss, enables time-travel debugging, and keeps replay fast.
