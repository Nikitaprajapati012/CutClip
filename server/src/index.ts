import { createApp } from './app.js';

const PORT = Number.parseInt(process.env.PORT ?? '8000', 10) || 8000;
const HOST = process.env.HOST ?? '0.0.0.0';

async function main() {
  const app = createApp();
  try {
    await app.listen({ port: PORT, host: HOST });
    console.log(`CutClip TypeScript server listening on http://${HOST}:${PORT}`);
  } catch (err) {
    console.error('Failed to start CutClip server:', err);
    process.exit(1);
  }
}

void main();
