import { createServer } from 'node:http';
import { createServerlessHandler } from './serverless.js';

// Register the listener synchronously so Vercel can capture it during import.
// The handler initialises Fastify once, on demand, and handles startup errors.
const handler = createServerlessHandler();
const server = createServer(handler);
server.once('close', () => void handler.close());
server.listen(3000, '127.0.0.1');
