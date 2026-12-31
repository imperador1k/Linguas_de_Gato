import { createServerlessHandler } from './serverless.js';

/**
 * Vercel serverless entrypoint (re-exported by apps/server/index.js).
 * Vercel's Node runtime detects the default export as a (req, res) handler.
 * The local server starts from main.ts instead.
 */
export default createServerlessHandler();
