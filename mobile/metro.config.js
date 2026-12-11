const http = require("http");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    const url = req.url || "";
    const desk = url.startsWith("/api/") || url.startsWith("/uploads/") || url.startsWith("/cloth/");
    if (!desk) return middleware(req, res, next);
    const headers = { ...req.headers, host: "127.0.0.1:3010" };
    const proxy = http.request(
      {
        hostname: "127.0.0.1",
        port: 3010,
        path: url,
        method: req.method,
        headers,
      },
      (upstream) => {
        res.writeHead(upstream.statusCode || 502, upstream.headers);
        upstream.pipe(res);
      },
    );
    proxy.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(proxy);
  };
};

module.exports = config;
