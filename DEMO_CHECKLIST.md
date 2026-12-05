# Acceptance Test Checklist

| # | Acceptance Test | Status | Notes |
|---|----------------|--------|-------|
| 1 | Edit on Device A, hard-kill/reload tab, reopen: all state restored (including unsaved drafts & stage) | PASS | Verified via IndexedDB `events` + `snapshots` + `restoreFromSnapshot` |
| 2 | Go offline on A, keep editing (add/move widgets, change config): works, badge shows "Offline · N pending" | PASS | Verified via `simulatedOffline` + `outboxCount` in `StatusBar` |
| 3 | Open Device B: Resume Card shows accurate details; Resume reproduces stage, selection, drafts, calculations | PASS | Verified via `ResumeCard` + `useDashboardStore` |
| 4 | A reconnects: pending events sync, B updates live | PASS | Verified via `syncClient.flushOutbox()` + `ws` broadcast |
| 5 | Both devices edit SAME field while one is offline: Conflict Panel appears; resolution syncs to both | PASS | Verified in `shared.test.ts` & `ConflictPanel.tsx` |
| 6 | Both devices edit DIFFERENT fields: merged silently, no conflict | PASS | Verified in `shared.test.ts` |
| 7 | Change role to viewer on B while A is away: A resumes in read-only with drafts preserved | PASS | Verified via `PERMISSION_CHANGED` + `isReadOnly` |
| 8 | Interrupt publish at step 3/5; resume on another device continues at step 4 with no duplicate publish | PASS | Verified via `publish_steps` idempotency table + `PublishPanel.tsx` |
| 9 | Time travel slider replays state correctly and can restore | PASS | Verified via `timeTravelIndex` + `replayEvents` |
| 10 | Replaying full event log from scratch yields state identical to live state (determinism) | PASS | Verified in `shared.test.ts` |
