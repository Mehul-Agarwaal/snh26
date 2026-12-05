# StateSync Dashboard — 3-Minute Demo Script

1. **Setup (0:00 – 0:20)**:
   - Run `npm run seed` and `npm run dev`.
   - Open `http://localhost:5173/demo` to show **Laptop A** and **Tablet B** side by side.

2. **Exact Working State & Crash Recovery (0:20 – 0:55)**:
   - On **Laptop A**, add a Line Chart, switch to the **Configure** stage, select the chart, and type `"Q4 Revenue (Draft)"` in the Title input without clicking Apply.
   - Click **Dev & Demo Controls → Simulate Crash (Reload)** on Laptop A.
   - Show that Laptop A instantly restores the widget, stage, selection, and the unsaved draft.

3. **Offline Edits & Cross-Device Resume (0:55 – 1:40)**:
   - On **Laptop A**, click **Go Offline**. Add a KPI Card — the status bar shows `Offline · N pending`.
   - Look at **Tablet B**: it shows the **Resume Card** (*"You were editing Sales Dashboard, at the Configure step, with Revenue Trend selected and 1 unsaved change on Laptop A"*).
   - Click **Resume Here** on Tablet B and watch the restoration timeline replay events, selection, and drafts.
   - Click **Go Online** on Laptop A — pending events flush and Tablet B updates live.

4. **Conflict Resolution (1:40 – 2:15)**:
   - Take **Laptop A** offline. Edit the Revenue Trend title to `"Laptop Revenue"` and click **Apply**.
   - On **Tablet B**, edit the same title to `"Tablet Revenue"` and click **Apply**.
   - Bring **Laptop A** back online. The **Conflict Panel** appears side-by-side. Click **Merge** — both devices sync the merged title.

5. **Resumable Publish & Permissions (2:15 – 3:00)**:
   - Switch to **Publish** stage on Laptop A. Enable **Drop Publish Network: ON** in Dev Controls and click **Start Publish**.
   - Publish interrupts at step 1/5 (or 3/5). Turn **Drop Publish Network: OFF**, then click **Resume Publish** on **Tablet B** — it continues from the exact interrupted step without restarting.
   - Briefly show **Time Travel** slider and `/debug` event log.
