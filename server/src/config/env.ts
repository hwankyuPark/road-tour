// 확장 규칙 3: 설정은 전부 .env 에서 읽어요. 코드에 값을 박지 않아요.
import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`.env 에 ${name} 값이 없어요`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  // DB 연결할 때 꺼내 쓰세요: required('DATABASE_URL')
  getDatabaseUrl: () => required('DATABASE_URL'),
  testUserId: process.env.TEST_USER_ID ?? 'test_user',
};
