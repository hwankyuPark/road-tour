// Express 앱 조립: 공통 미들웨어 → 라우터 연결 → 에러 처리 순서
import express from 'express';
import cors from 'cors';
import routeRouter from './routers/route.router';
import placeRouter from './routers/place.router';
import { errorHandler } from './common/errorHandler';
import {pool} from './common/db';
export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // 서버가 살아 있는지 확인용
  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 확장 규칙 4: 주소에 버전(/api/v1)을 붙여요
  app.use('/api/v1/routes', routeRouter);
  app.use('/api/v1/places', placeRouter);

  // 에러 처리는 항상 맨 마지막에 둬요
  app.use(errorHandler);

  return app;
}
