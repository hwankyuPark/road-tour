// 서버 시작점: 앱을 만들고 포트를 열기만 해요
import { createApp } from './app';
import { env } from './config/env';

const app = createApp();

app.listen(env.port, () => {
  console.log(`[road-tour-server] http://localhost:${env.port} 에서 실행 중`);
});
