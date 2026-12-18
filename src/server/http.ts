import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { adminClient, authClient, isProduction } from './config.js';

export function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

declare module 'express-serve-static-core' {
  interface Request {
    userId?: string;
  }
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function parseBody<S extends z.ZodType>(req: Request, schema: S): z.infer<S> {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    throw new HttpError(400, result.error.issues[0]?.message ?? 'Requisição inválida.');
  }
  return result.data;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!authClient) {
    return res
      .status(500)
      .json({ error: 'Autenticação do servidor não configurada (VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY ausentes).' });
  }
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Não autenticado.' });
  }
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
  }
  req.userId = data.user.id;
  next();
}

const RATE_LIMIT_WINDOW_SECONDS = 10 * 60;
const RATE_LIMIT_MAX_REQUESTS = 30;

export async function rateLimit(req: Request, res: Response, next: NextFunction) {
  if (!adminClient || !req.userId) {
    if (isProduction) {
      return res.status(503).json({ error: 'Serviço temporariamente indisponível.' });
    }
    return next();
  }
  const { data: allowed, error } = await adminClient.rpc('check_and_increment_rate_limit', {
    p_user_id: req.userId,
    p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
    p_max_requests: RATE_LIMIT_MAX_REQUESTS,
  });
  if (error) {
    console.error('Erro ao checar rate limit:', error);
    return res.status(503).json({ error: 'Serviço temporariamente indisponível. Tente novamente em instantes.' });
  }
  if (!allowed) {
    return res
      .status(429)
      .json({ error: 'Muitas requisições em pouco tempo. Aguarde alguns minutos e tente novamente.' });
  }
  next();
}

function clientIp(req: Request): string {
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp) return realIp;
  const forwarded = req.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim();
  return first || req.ip || 'unknown';
}

const MAX_TRACKED_IPS = 10_000;

const IP_RATE_LIMIT_MESSAGE = 'Muitas requisições em pouco tempo. Aguarde um instante e tente novamente.';

export function ipRateLimit({ windowMs, max }: { windowMs: number; max: number }) {
  const hits = new Map<string, { windowStart: number; count: number }>();
  const windowSeconds = Math.ceil(windowMs / 1000);

  function checkInMemory(ip: string): { allowed: boolean; retryAfterSeconds: number } {
    const now = Date.now();
    if (hits.size > MAX_TRACKED_IPS) {
      for (const [key, entry] of hits) {
        if (now - entry.windowStart >= windowMs) hits.delete(key);
      }
      if (hits.size > MAX_TRACKED_IPS) hits.clear();
    }
    const entry = hits.get(ip);
    if (!entry || now - entry.windowStart >= windowMs) {
      hits.set(ip, { windowStart: now, count: 1 });
      return { allowed: true, retryAfterSeconds: 0 };
    }
    entry.count += 1;
    return {
      allowed: entry.count <= max,
      retryAfterSeconds: Math.ceil((entry.windowStart + windowMs - now) / 1000),
    };
  }

  return async (req: Request, res: Response, next: NextFunction) => {
    const ip = clientIp(req);
    let result: { allowed: boolean; retryAfterSeconds: number } | null = null;

    if (adminClient) {
      const key = createHash('sha256').update(`${req.baseUrl}|${ip}`).digest('hex');
      try {
        const { data: allowed, error } = await adminClient.rpc('check_and_increment_ip_rate_limit', {
          p_key: key,
          p_window_seconds: windowSeconds,
          p_max_requests: max,
        });
        if (error) throw error;
        result = { allowed: allowed === true, retryAfterSeconds: windowSeconds };
      } catch (error) {
        console.error('Erro ao checar rate limit por IP:', error);
      }
    }

    result ??= checkInMemory(ip);

    if (!result.allowed) {
      res.set('Retry-After', String(result.retryAfterSeconds));
      return res.status(429).json({ error: IP_RATE_LIMIT_MESSAGE });
    }
    next();
  };
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error('Erro não tratado na API:', error);
  return res.status(500).json({ error: errorMessage(error, 'Erro interno do servidor.') });
}
