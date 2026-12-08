// Translation between HTTP and the rest of the program. No business rules here.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DomainError } from '../domain/errors.js';
import { createRouter } from './router.js';
import { SECURITY_HEADERS } from './securityHeaders.js';

const PUBLIC_DIR = fileURLToPath(new URL('../../public', import.meta.url));
const MAX_BODY_BYTES = 100_000;

const STATUS = {
  VALIDATION: 400,
  BAD_JSON: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  PAYMENT_DECLINED: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  BOOKING_EXPIRED: 410,
  OFFER_EXPIRED: 410,
  REFUND_FAILED: 502,
  INVALID: 400,
  RATE_LIMITED: 429,
};

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': TYPES['.json'] });
  res.end(JSON.stringify(body));
}

function sendError(res, error) {
  if (error instanceof DomainError) {
    // Anything not listed is a clash with the current state: 409.
    sendJson(res, STATUS[error.code] ?? 409, { error: { code: error.code, message: error.message } });
    return;
  }
  console.error(error); // the details stay on the server
  sendJson(res, 500, { error: { code: 'INTERNAL', message: 'Something went wrong' } });
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new DomainError('PAYLOAD_TOO_LARGE', 'Request body is too large');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new DomainError('BAD_JSON', 'Request body is not valid JSON');
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new DomainError('BAD_JSON', 'Request body must be a JSON object');
  }
  return body;
}

async function serveStatic(res, path, publicDir) {
  const notFound = new DomainError('NOT_FOUND', 'Not found');
  let decoded;
  try {
    decoded = decodeURIComponent(path === '/' ? '/index.html' : path);
  } catch {
    throw notFound;
  }
  const file = resolve(join(publicDir, decoded));
  if (!file.startsWith(publicDir + sep)) throw notFound;

  let content;
  try {
    content = await readFile(file);
  } catch {
    throw notFound;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(content);
}

export function createApp({ register = () => {}, publicDir = PUBLIC_DIR } = {}) {
  const router = createRouter();
  router.add('GET', '/health', () => ({ body: { status: 'ok' } }));
  register(router);

  return createServer(async (req, res) => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
    try {
      // The path is taken as sent, so "..%2f" tricks reach the check in serveStatic.
      const mark = req.url.indexOf('?');
      const path = mark === -1 ? req.url : req.url.slice(0, mark);
      const search = mark === -1 ? '' : req.url.slice(mark + 1);
      // HEAD is a GET without the body; Node leaves the body out by itself.
      const method = req.method === 'HEAD' ? 'GET' : req.method;
      const match = router.match(method, path);

      if (match) {
        const body = method === 'GET' ? {} : await readJson(req);
        const result = await match.handler({
          req,
          params: match.params,
          query: Object.fromEntries(new URLSearchParams(search)),
          body,
        });
        sendJson(res, result.status ?? 200, result.body);
      } else if (method === 'GET' && !path.startsWith('/api/')) {
        await serveStatic(res, path, publicDir);
      } else {
        throw new DomainError('NOT_FOUND', 'Not found');
      }
    } catch (error) {
      sendError(res, error);
    }
  });
}
