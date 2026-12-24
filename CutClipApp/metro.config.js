const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const API_PROXY_PREFIX = '/__cutfit_api';
const BACKEND_HOST = '127.0.0.1';
const BACKEND_PORT = 8000;
const SERVER_DIR = path.resolve(__dirname, '..', 'server');

let backendChild = null;
let backendStartPromise = null;

function isBackendListening(timeoutMs = 350) {
  return new Promise(resolve => {
    const sock = net.createConnection({ host: BACKEND_HOST, port: BACKEND_PORT });
    let settled = false;
    const finish = ok => {
      if (settled) return;
      settled = true;
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
  });
}

function tryAdbReverseBackend() {
  execFile('adb', ['reverse', `tcp:${BACKEND_PORT}`, `tcp:${BACKEND_PORT}`], { timeout: 2500 }, () => {
    // Best-effort only: adb may not be on PATH or no device attached
  });
}

async function ensureBackendRunning() {
  if (await isBackendListening()) {
    return true;
  }
  if (backendStartPromise) {
    return backendStartPromise;
  }

  backendStartPromise = (async () => {
    try {
      const tsxCli = path.join(SERVER_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs');
      const srcEntry = path.join(SERVER_DIR, 'src', 'index.ts');
      const distEntry = path.join(SERVER_DIR, 'dist', 'index.js');

      let args = null;
      if (fs.existsSync(tsxCli) && fs.existsSync(srcEntry)) {
        args = [tsxCli, srcEntry];
      } else if (fs.existsSync(distEntry)) {
        args = [distEntry];
      }
      if (!args) {
        return false;
      }

      if (!backendChild || backendChild.killed || backendChild.exitCode !== null) {
        const child = spawn(process.execPath, args, {
          cwd: SERVER_DIR,
          env: { ...process.env, PORT: String(BACKEND_PORT) },
          stdio: ['ignore', 'pipe', 'pipe'],
          detached: false,
        });
        backendChild = child;
        child.stdout?.on('data', chunk => {
          const line = String(chunk).trim();
          if (line) console.log(`[CutFit Backend] ${line}`);
        });
        child.stderr?.on('data', chunk => {
          const line = String(chunk).trim();
          if (line) console.warn(`[CutFit Backend] ${line}`);
        });
        child.once('exit', () => {
          if (backendChild === child) {
            backendChild = null;
          }
        });
      }

      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        if (await isBackendListening(250)) {
          tryAdbReverseBackend();
          return true;
        }
        await new Promise(r => setTimeout(r, 150));
      }
      return false;
    } finally {
      backendStartPromise = null;
    }
  })();

  return backendStartPromise;
}

if (!process.env.JEST_WORKER_ID) {
  void ensureBackendRunning();
  tryAdbReverseBackend();
  const cleanupBackend = () => {
    if (backendChild && !backendChild.killed && backendChild.exitCode === null) {
      try {
        backendChild.kill('SIGTERM');
      } catch {
        // Ignore cleanup errors
      }
    }
  };
  process.once('exit', cleanupBackend);
  process.once('SIGINT', () => {
    cleanupBackend();
    process.exit(0);
  });
  process.once('SIGTERM', () => {
    cleanupBackend();
    process.exit(0);
  });
}

function getLanApiCandidates() {
  const urls = [];
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    for (const info of list || []) {
      if (info && info.family === 'IPv4' && !info.internal && info.address) {
        urls.push(`http://${info.address}:${BACKEND_PORT}`);
      }
    }
  }
  urls.push(`http://${BACKEND_HOST}:${BACKEND_PORT}`);
  return Array.from(new Set(urls));
}

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  transformer: {
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true,
      },
    }),
  },
  server: {
    enhanceMiddleware: metroMiddleware => {
      return (req, res, next) => {
        const reqUrl = req.url || '';
        if (reqUrl === '/__cutfit_host' || reqUrl.startsWith('/__cutfit_host?')) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              candidates: getLanApiCandidates(),
              port: BACKEND_PORT,
            }),
          );
          return;
        }

        if (
          reqUrl === API_PROXY_PREFIX ||
          reqUrl.startsWith(`${API_PROXY_PREFIX}/`) ||
          reqUrl.startsWith(`${API_PROXY_PREFIX}?`)
        ) {
          const targetPath = reqUrl.slice(API_PROXY_PREFIX.length) || '/';
          const headers = { ...req.headers, host: `${BACKEND_HOST}:${BACKEND_PORT}` };
          const forwardRequest = () => {
            const proxyReq = http.request(
              {
                hostname: BACKEND_HOST,
                port: BACKEND_PORT,
                path: targetPath,
                method: req.method,
                headers,
                timeout: 0,
              },
              proxyRes => {
                res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
                proxyRes.pipe(res);
              },
            );
            proxyReq.setTimeout(0);
            proxyReq.on('error', err => {
              if (!res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ detail: `Backend proxy error: ${err.message}` }));
              } else {
                res.destroy(err);
              }
            });
            req.on('aborted', () => proxyReq.destroy());
            req.resume();
            req.pipe(proxyReq);
          };

          req.pause();
          void isBackendListening(200).then(up => {
            if (up) {
              forwardRequest();
              return;
            }
            void ensureBackendRunning().then(() => forwardRequest());
          });
          return;
        }

        return metroMiddleware(req, res, next);
      };
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
