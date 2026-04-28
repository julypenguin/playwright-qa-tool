"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const runner_1 = require("./runner");
const PORT = Number(process.env.PORT) || 3210;
const app = (0, express_1.default)();
app.use(express_1.default.json());
// =====================================================================
// 靜態檔案：UI（index.html 等）
// =====================================================================
const candidates = [
    path_1.default.resolve(__dirname, '..', 'src', 'public'),
    path_1.default.resolve(__dirname, 'public'),
    path_1.default.resolve(__dirname, '..', 'public'),
];
const publicDir = candidates.find((p) => fs_1.default.existsSync(path_1.default.join(p, 'index.html'))) ?? candidates[0];
app.use(express_1.default.static(publicDir));
// =====================================================================
// 全域共用狀態
// =====================================================================
const runner = new runner_1.TestRunner();
// 每個測試最新狀態 / 結果
const latestStatus = new Map();
const latestResult = new Map();
runner_1.testCases.forEach((tc) => latestStatus.set(tc.id, 'pending'));
let isRunning = false;
const sseClients = new Set();
function broadcast(msg) {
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
app.get('/api/tests', (_req, res) => {
    res.json({
        baseURL: runner.getBaseUrl(),
        baseURLs: runner.getAvailableBaseUrls(),
        tests: runner_1.testCases.map((tc) => ({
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
app.get('/api/base-url', (_req, res) => {
    res.json({
        current: runner.getBaseUrl(),
        available: runner.getAvailableBaseUrls(),
    });
});
app.post('/api/base-url', async (req, res) => {
    const { url } = req.body ?? {};
    if (typeof url !== 'string') {
        res.status(400).json({ error: 'url 必須是字串' });
        return;
    }
    try {
        await runner.setBaseUrl(url);
        isRunning = false;
        broadcast({ type: 'done', payload: {} });
        res.json({
            ok: true,
            current: runner.getBaseUrl(),
            hasState: runner.hasAuthState(),
        });
    }
    catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
});
app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    // 連線時補一次完整狀態
    res.write(`data: ${JSON.stringify({
        type: 'snapshot',
        payload: runner_1.testCases.map((tc) => ({
            id: tc.id,
            status: latestStatus.get(tc.id) ?? 'pending',
            result: latestResult.get(tc.id) ?? null,
        })),
    })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
});
app.post('/api/run/:id', async (req, res) => {
    if (isRunning) {
        res.status(409).json({ error: '已有測試正在執行，請等待完成' });
        return;
    }
    const tc = runner_1.testCases.find((t) => t.id === req.params.id);
    if (!tc) {
        res.status(404).json({ error: 'Test not found' });
        return;
    }
    isRunning = true;
    broadcast({ type: 'running', payload: { ids: [tc.id] } });
    try {
        const result = await runner.runOne(tc);
        res.json({ result });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        res.status(500).json({ error: msg });
    }
    finally {
        isRunning = false;
        broadcast({ type: 'done', payload: {} });
    }
});
app.post('/api/run-all', async (_req, res) => {
    if (isRunning) {
        res.status(409).json({ error: '已有測試正在執行，請等待完成' });
        return;
    }
    isRunning = true;
    broadcast({ type: 'running', payload: { ids: runner_1.testCases.map((t) => t.id) } });
    // 重置所有 pending
    runner_1.testCases.forEach((tc) => latestStatus.set(tc.id, 'pending'));
    // 不阻塞回傳
    res.json({ ok: true, total: runner_1.testCases.length });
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
// ---- 登入工作階段（cookies + localStorage）----
app.get('/api/auth/status', (_req, res) => {
    res.json({ hasState: runner.hasAuthState() });
});
app.post('/api/auth/open', async (_req, res) => {
    // 開一個 Playwright 視窗到首頁，讓 QA 在裡面手動完成登入；不會自動關閉。
    try {
        await runner.openManualLogin();
        res.json({ ok: true });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
});
app.post('/api/auth/save', async (_req, res) => {
    try {
        await runner.saveAuthState();
        res.json({ ok: true, hasState: runner.hasAuthState() });
    }
    catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
});
app.post('/api/auth/clear', async (_req, res) => {
    try {
        await runner.clearAuthState();
        res.json({ ok: true, hasState: runner.hasAuthState() });
    }
    catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
});
app.post('/api/stop', async (_req, res) => {
    if (isRunning) {
        // ── 模式 A：停止 ─────────────────────────────────────
        // 中斷執行迴圈 + 關掉瀏覽器，但**保留**已跑出的結果，
        // 讓 QA 看到中止前完成的測試成績。
        runner.requestStop();
        await runner.closeBrowser();
        isRunning = false;
        broadcast({ type: 'done', payload: {} });
        res.json({ ok: true, action: 'stopped' });
        return;
    }
    // ── 模式 B：重置 ─────────────────────────────────────
    // 沒在跑時按 → 把所有狀態清回「待測」，但不動瀏覽器
    // （避免打斷 QA 正在進行的「手動登入」視窗）。
    for (const tc of runner_1.testCases) {
        latestStatus.set(tc.id, 'pending');
        latestResult.delete(tc.id);
    }
    broadcast({
        type: 'snapshot',
        payload: runner_1.testCases.map((tc) => ({
            id: tc.id,
            status: 'pending',
            result: null,
        })),
    });
    res.json({ ok: true, action: 'reset' });
});
// =====================================================================
// 啟動
// =====================================================================
const httpServer = app.listen(PORT, () => {
    const url = `http://localhost:${PORT}`;
    console.log('=================================================');
    console.log('  QA 自動化驗證工具已啟動');
    console.log(`  操作介面：${url}`);
    console.log(`  目前目標：${runner.getBaseUrl()}`);
    console.log(`  共 ${runner_1.testCases.length} 個測試案例`);
    console.log('=================================================');
});
// 友善的 port 衝突訊息（避免噴 stack trace 嚇到 QA）
httpServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error('');
        console.error(`[X] Port ${PORT} 已被其他程式佔用。`);
        console.error('    可能是上一次的工具還在跑，請：');
        console.error('    - macOS / Linux:  kill $(lsof -t -i :' + PORT + ')');
        console.error('    - Windows:        netstat -ano | findstr :' + PORT);
        console.error('                      然後 taskkill /F /PID <顯示的 PID>');
        console.error('');
        console.error(`    或用其他 port：PORT=3211 npm start`);
        console.error('');
        process.exit(1);
    }
    throw err;
});
// 退出時優雅關閉瀏覽器
const shutdown = async () => {
    console.log('正在關閉瀏覽器…');
    await runner.closeBrowser();
    process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
