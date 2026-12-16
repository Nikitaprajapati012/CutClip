const http = require('node:http');
const os = require('node:os');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const API_PROXY_PREFIX = '/__cutfit_api';
const BACKEND_HOST = '127.0.0.1';
const BACKEND_PORT = 8000;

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
          req.pipe(proxyReq);
          return;
        }

        return metroMiddleware(req, res, next);
      };
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
