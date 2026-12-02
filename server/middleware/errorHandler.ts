import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err) {
    const prismaCode = (err as { code?: string }).code;
    if (prismaCode === 'P2002') {
      res.status(409).json({ error: 'A record with this value already exists.' });
      return;
    }
    if (prismaCode === 'P2025') {
      res.status(404).json({ error: 'Requested record was not found.' });
      return;
    }
    if (prismaCode === 'P1001' || prismaCode === 'P1000') {
      res.status(503).json({
        error: 'Database connection unavailable. Please check DATABASE_URL and ensure PostgreSQL is running.',
      });
      return;
    }
  }

  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Something went wrong on our end. Please try again.' });
}
