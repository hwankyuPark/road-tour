// [직접 타이핑] DB 커넥션 풀
// 확장 규칙 7: 풀은 여기서 딱 하나만 만들고, 모든 repository 가 이걸 같이 써요.
//
// 할 일
// 1. 'pg' 에서 Pool 가져오기
// 2. env.getDatabaseUrl() 로 connectionString 을 넣어 Pool 만들기
// 3. 만든 pool 을 export 하기

import {Pool} from 'pg';
import {env} from '../config/env';

export const pool = new Pool({
    connectionString:env.getDatabaseUrl(),
    max:10,                         // 동시에 연결
    idleTimeoutMillis:30_000,        // 타임 아웃 30
    connectionTimeoutMillis:5_000   // 5초 안에 연결 못 하면 에러
});

pool.on('error', (err) =>{
    console.error('[db] 오류 발생', err);
});
