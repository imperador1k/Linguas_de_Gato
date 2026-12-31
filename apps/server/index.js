import { createServer } from 'node:http';

// Vercel captures listen() synchronously. Load the packaged app only once
// the listener exists, so missing build artefacts return a controlled error.
let loading;
const server = createServer(async (req, res) => {
  try {
    loading ??= import('./dist/serverless.js').then(({ createServerlessHandler }) => createServerlessHandler());
    const handler = await loading;
    await handler(req, res);
  } catch (error) {
    console.error('API bootstrap failed', error);
    if (res.headersSent) return res.destroy();
    const missing = error?.code === 'ERR_MODULE_NOT_FOUND' || error?.code === 'MODULE_NOT_FOUND';
    const reason = missing ? (error.message.includes('dist/serverless.js') ? 'API_BUILD_MISSING' : 'API_DEPENDENCY_MISSING') : 'API_STARTUP_FAILED';
    res.writeHead(500, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: reason } }));
  }
});
server.listen(3000, '127.0.0.1');
