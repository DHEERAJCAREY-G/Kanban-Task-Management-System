import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

function normalizeBase(raw) {
  if (!raw || raw === '/') return '/';
  if (raw === './') return './';
  const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function detectCloudEditorBase() {
  if (process.env.VITE_BASE) {
    return normalizeBase(process.env.VITE_BASE);
  }
  // code-server / VS Code Web often exposes VSCODE_PROXY_URI like https://host/proxy/{{port}}/
  const proxyUri = process.env.VSCODE_PROXY_URI;
  if (proxyUri) {
    try {
      const resolved = new URL(proxyUri.replace('{{port}}', '5173'));
      if (resolved.pathname && resolved.pathname !== '/') {
        return normalizeBase(resolved.pathname);
      }
    } catch {
      // Ignore malformed VSCODE_PROXY_URI and fall back to default base.
    }
  }
  return '/';
}

function proxyPrefixCompatPlugin() {
  let prefix = '';

  const rewriteProxyUrl = (url) => {
    if (!url || !prefix || prefix === '.') return url;

    if (url.startsWith(`${prefix}/api`) || url.startsWith(`${prefix}/socket.io`)) {
      return url.slice(prefix.length) || '/';
    }
    if (url.startsWith('/api') || url.startsWith('/socket.io')) {
      return url;
    }
    if (!url.startsWith(prefix)) {
      return `${prefix}${url.startsWith('/') ? '' : '/'}${url}`;
    }
    return url;
  };

  return {
    name: 'cloud-proxy-prefix-compat',
    configResolved(config) {
      const normalized = normalizeBase(config.base);
      prefix = normalized !== '/' && normalized !== './' ? normalized.replace(/\/+$/, '') : '';
    },
    configureServer(server) {
      if (!prefix) return;

      server.middlewares.use((req, _res, next) => {
        if (req.url) {
          req.url = rewriteProxyUrl(req.url);
        }
        next();
      });

      if (server.httpServer) {
        server.httpServer.prependListener('upgrade', (req) => {
          if (req.url) {
            req.url = rewriteProxyUrl(req.url);
          }
        });
      }
    },
    configurePreviewServer(server) {
      const stripPreviewApiPrefix = (url) =>
        url.replace(/^.*?\/(?:abs)?proxy\/\d+(?=\/(?:api|socket\.io)(?:\/|$|\?))/, '');

      server.middlewares.use((req, _res, next) => {
        if (req.url) {
          req.url = stripPreviewApiPrefix(req.url);
        }
        next();
      });

      if (server.httpServer) {
        server.httpServer.prependListener('upgrade', (req) => {
          if (req.url) {
            req.url = stripPreviewApiPrefix(req.url);
          }
        });
      }
    },
  };
}

export default defineConfig(({ command, isPreview }) => {
  const backendTarget = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8080';
  const base =
    (command === 'build' || isPreview) && !process.env.VITE_BASE
      ? './'
      : detectCloudEditorBase();

  const proxy = {
    '/api': {
      target: backendTarget,
      changeOrigin: true,
      configure(proxyServer) {
        proxyServer.on('proxyReq', (proxyReq) => {
          proxyReq.setHeader('origin', 'http://localhost:5173');
        });
      },
    },
    '/socket.io': {
      target: backendTarget,
      changeOrigin: true,
      ws: true,
      configure(proxyServer) {
        proxyServer.on('proxyReq', (proxyReq) => {
          proxyReq.setHeader('origin', 'http://localhost:5173');
        });
        proxyServer.on('proxyReqWs', (proxyReq) => {
          proxyReq.setHeader('origin', 'http://localhost:5173');
        });
      },
    },
  };

  const serverConfig = {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    proxy,
  };

  return {
    base,
    plugins: [react(), tailwind(), proxyPrefixCompatPlugin()],
    server: serverConfig,
    preview: { ...serverConfig },
  };
});
