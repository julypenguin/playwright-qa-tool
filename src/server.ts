import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { TestRunner, testCases, TestStatus, TestResult, BASE_URL } from './runner';

const PORT = 3210;

const app = express();
app.use(express.json());

// =====================================================================
// 靜態檔案：UI（index.html 等）
// =====================================================================

const candidates = [
  path.resolve(__dirname, '..', 'src', 'public'),
  path.resolve(__dirname, 'public'),
  path.resolve(__dirname, '..', 'public'),
];
const publicDir = candidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) ?? candidates[0];
app.use(express.static(publicDir));

// =====================================================================
// 全域共用狀態
// =====================================================================

const runner = new TestRunner();

// 每個測試最新狀態 / 結果
const latestStatus = new Map<string, TestStatus>();
const latestResult = new Map<string, TestResult>();
testCases.forEach((tc) => latestStatus.set(tc.id, 'pending'));

let isRunning = false;

// =====================================================================
// SSE 廣播
// =====================================================================

interface SSEMessage {
  type: 'status' | 'log' | 'result' | 'done' | 'running';
  payload: unknown;
}

const sseClients = new Set<Response>();

function broadcast(msg: SSEMessage): void {
  const data = `data: ${JSON.stringify(msg)}\n\n`;
  for (const res of sseClients) {
    res.write(data);
  }
}

runner.on('status', (p) => {
  latestStatus.set(p.testId, p.status);
  broadcast({ type: 'status', payload: p });
});
runner.on('log', (p) => {
  broadcast({ type: 'log', payload: p });
});
runner.on('result', (p) => {
  latestResult.set(p.testId, p.result);
  broadcast({ type: 'result', payload: p });
});
runner.on('done', () => {
  isRunning = false;
  broadcast({ type: 'done', payload: {} });
});

// =====================================================================
// API
// =====================================================================

app.get('/api/tests', (_req: Request, res: Response) => {
  res.json({
    baseURL: BASE_URL,
    tests: testCases.map((tc) => ({
      id: tc.id,
      category: tc.category,
      topic: tc.topic,
      checkPoint: tc.checkPoint,
      requiresLogin: !!tc.requiresLogin,
      status: latestStatus.get(tc.id) ?? 'pending',
      result: latestResult.get(tc.id) ?? null,
    })),
    isRunning,
  });
});

app.get('/api/events', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  // 連線時補一次完整狀態
  res.write(
    `data: ${JSON.stringify({
      type: 'snapshot',
      payload: testCases.map((tc) => ({
        id: tc.id,
        status: latestStatus.get(tc.id) ?? 'pending',
        result: latestResult.get(tc.id) ?? null,
      })),
    })}\n\n`,
  );
  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
});

app.post('/api/run/:id', async (req: Request, res: Response) => {
  if (isRunning) {
    res.status(409).json({ error: '已有測試正在執行，請等待完成' });
    return;
  }
  const tc = testCases.find((t) => t.id === req.params.id);
  if (!tc) {
    res.status(404).json({ error: 'Test not found' });
    return;
  }
  isRunning = true;
  broadcast({ type: 'running', payload: { ids: [tc.id] } });
  try {
    const result = await runner.runOne(tc);
    res.json({ result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: msg });
  } finally {
    isRunning = false;
    broadcast({ type: 'done', payload: {} });
  }
});

app.post('/api/run-all', async (_req: Request, res: Response) => {
  if (isRunning) {
    res.status(409).json({ error: '已有測試正在執行，請等待完成' });
    return;
  }
  isRunning = true;
  broadcast({ type: 'running', payload: { ids: testCases.map((t) => t.id) } });
  // 重置所有 pending
  testCases.forEach((tc) => latestStatus.set(tc.id, 'pending'));
  // 不阻塞回傳
  res.json({ ok: true, total: testCases.length });
  runner
    .runAll()
    .catch((err) => {
      broadcast({
        type: 'log',
        payload: { testId: 'global', msg: `runAll error: ${err}` },
      });
    })
    .finally(() => {
      isRunning = false;
      broadcast({ type: 'done', payload: {} });
    });
});

app.get('/api/credentials', (_req: Request, res: Response) => {
  res.json(runner.getCredentials());
});

app.post('/api/credentials', (req: Request, res: Response) => {
  const { username = '', password = '' } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'username / password 必須是字串' });
    return;
  }
  runner.setCredentials({ username, password });
  res.json(runner.getCredentials());
});

app.post('/api/stop', async (_req: Request, res: Response) => {
  await runner.closeBrowser();
  isRunning = false;
  broadcast({ type: 'done', payload: {} });
  res.json({ ok: true });
});

// =====================================================================
// 啟動
// =====================================================================

app.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log('=================================================');
  console.log('  QA 自動化驗證工具已啟動');
  console.log(`  操作介面：${url}`);
  console.log(`  測試目標：${BASE_URL}`);
  console.log(`  共 ${testCases.length} 個測試案例`);
  console.log('=================================================');
});

// 退出時優雅關閉瀏覽器
const shutdown = async () => {
  console.log('正在關閉瀏覽器…');
  await runner.closeBrowser();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
