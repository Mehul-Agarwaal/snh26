import express from 'express';
import cors from 'cors';
import { createInitialState } from '@statesync/shared';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, dashboardId: createInitialState().dashboardId });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`[server] StateSync server listening on http://localhost:${PORT}`);
});
