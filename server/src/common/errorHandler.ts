// 어디서든 throw 된 에러가 마지막에 여기로 모여요
import type { NextFunction, Request, Response } from 'express';
import { fail } from './apiResponse';

// 일부러 상태코드를 정해서 던지고 싶을 때: throw new HttpError(404, '동선이 없어요')
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json(fail(err.message));
    return;
  }
  console.error(err);
  res.status(500).json(fail('서버 오류가 발생했어요'));
}
