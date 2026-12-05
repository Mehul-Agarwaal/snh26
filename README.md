# StateSync Dashboard

**StateSync Dashboard** is a cross-device, offline-first dashboard builder whose core feature is reconstructing a user's **exact working state** (not just saved data) on any device.

## Problem: "Websites That Resume Themselves"
Modern web apps lose unsaved inputs, scroll/selection context, in-progress workflows, and offline edits when switching devices or losing connectivity. StateSync captures **all 7 layers of working state**:
1. **Document**: widgets, layout, per-field chart configs
2. **UI Position**: selected widget, scroll position, zoom, open panels
3. **Workflow Stage**: Design → Connect Data → Configure → Review → Publish
4. **Unsaved Work**: half-typed inputs (`DRAFT_UPDATE`), uncommitted drafts
5. **Temporary Calculations**: "Selection Summary" (sum/avg/count) of selected widgets
6. **In-Flight Actions**: 5-step idempotent Publish workflow resumable mid-flight
7. **Permissions & History**: role-based data-source access (`viewer`, `editor`, `admin`) and full time-travel event log

## Architecture

```mermaid
flowchart LR
  subgraph Client["Web App (Vite + React + Zustand)"]
    UI[Canvas / Stepper / Config] --> Reducer[Shared Pure Reducer + HLC]
    Reducer --> IDB[(IndexedDB: events + outbox + snapshots)]
    IDB --> Sync[WebSocket Sync Client]
  end
  subgraph Server["Node + Express + ws"]
    WS[WebSocket Hub] --> SQLite[(SQLite: events + devices + publish_steps)]
    REST[Idempotent Publish & Dataset API] --> SQLite
  end
  Sync <-->|HELLO / EVENTS / ACK / DEVICES| WS
```

## Quick Start

```bash
npm install
npm run seed   # Optional: pre-populate Laptop A's working session
npm run dev    # Starts server (:3001) and web (:5173)
```

- **Main App**: http://localhost:5173
- **Multi-Device Demo**: http://localhost:5173/demo
- **Debug Inspector**: http://localhost:5173/debug
