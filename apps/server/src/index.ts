import { createServerlessHandler } from './serverless.js';

/**
 * Vercel serverless entrypoint (re-exported by apps/server/index.js).
 * The local server starts from main.ts instead.
 */
export default createServerlessHandler();
