import type { IncomingMessage, ServerResponse } from 'node:http';
import { getAutoNotifyStatus } from '../../src/lib/autoNotifyServer.ts';

type VercelRequest = IncomingMessage & {
  method?: string;
};

type VercelResponse = ServerResponse & {
  status?: (code: number) => VercelResponse;
  json?: (data: unknown) => void;
};

function sendJson(res: VercelResponse, status: number, body: Record<string, unknown>) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (typeof res.status === 'function') {
    const next = res.status(status);
    if (typeof next.json === 'function') {
      next.json(body);
      return;
    }
  }
  res.statusCode = status;
  res.end(JSON.stringify(body));
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  sendJson(res, 200, getAutoNotifyStatus(process.env));
}
