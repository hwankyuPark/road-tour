# 프로젝트 구조

> 최종 수정: 2026-12-11

로드투어는 **앱(React Native / Expo)** 과 **서버(Node.js / Express)** 를 한 저장소에서 관리해요. 서버는 PostgreSQL DB와만 대화하고, 앱은 서버 API를 통해서만 DB 데이터를 읽고 써요.

![전체 구성도](images/architecture.svg)

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 앱 | Expo 58, React Native 0.88, TypeScript, React Navigation (bottom tabs), reanimated, gesture-handler |
| 서버 | Node.js, Express 5, TypeScript, `pg` (커넥션 풀), dotenv, cors, tsx |
| DB | PostgreSQL |
| 외부 API | 카카오 로컬 API (장소 검색), OpenAI `gpt-4o-mini` (주소 추출) |
| 패키지 관리 | yarn |

## 폴더 구조

```
road-tour/
├─ src/                      앱
│  ├─ App.tsx                앱 진입 (GestureHandlerRootView, 탭 네비게이션)
│  ├─ screens/               화면 단위 (home, login, adressList ...)
│  ├─ components/            화면을 구성하는 UI 조각 (card, banner, home)
│  ├─ hooks/                 Provider + useHome() (화면에서 상태를 꺼내 쓰는 곳)
│  ├─ context/               homeContext.ts — 상태와 핸들러(로직)가 모이는 곳
│  ├─ module/
│  │  ├─ api/                서버 호출 전용 (아래 "앱 → 서버" 참고)
│  │  ├─ address/            카카오 검색, OpenAI 추출, 후보 정렬, 주변 추천
│  │  └─ navigation/         T맵, 네이버지도 딥링크
│  └─ css/                   스타일
│
├─ server/                   서버 (앱과 별도로 package.json, node_modules 를 가져요)
│  ├─ http/                  WebStorm HTTP Client 테스트 파일
│  └─ src/
│     ├─ index.ts            서버 시작 (포트 열기)
│     ├─ app.ts              미들웨어 → 라우터 연결 → 에러 처리
│     ├─ config/env.ts       .env 읽기
│     ├─ common/             db.ts (커넥션 풀), apiResponse.ts, errorHandler.ts
│     ├─ routers/            URL ↔ controller 연결
│     ├─ controllers/        요청 받기 (req 에서 값 꺼내기 → service → 응답)
│     ├─ services/           규칙 (검사, 중복 방지, 여러 repository 조합)
│     ├─ repositories/       DB 호출 (pool.query)
│     ├─ sql/                쿼리문 모음
│     └─ types/              테이블 한 줄의 모양
│
└─ docs/                     문서 (이 폴더)
```

### 파일 이름 규칙

- **폴더는 "무슨 역할인가"**, **파일 이름은 "무엇을 다루는가"** 로 나눠요.
  - `controllers/place.controller.ts` → 목적지(places)의 요청 받기
  - `sql/route.sql.ts` → 동선(routes)의 쿼리
- 확장자: JSX가 있으면 `.tsx`, 없으면 `.ts`.

## 요청 한 번의 흐름

예: 주행 중 카드에서 **도착 완료** 를 누르면

```mermaid
sequenceDiagram
    participant UI as 화면 (searchCard)
    participant Ctx as homeContext
    participant Api as module/api
    participant R as routers
    participant C as controllers
    participant S as services
    participant Repo as repositories
    participant DB as PostgreSQL

    UI->>Ctx: handleCompleteDestination(id)
    Ctx->>Ctx: 화면 먼저 완료 처리
    Ctx->>Api: placeApi.update(id, { is_completed: true })
    Api->>R: PATCH /api/v1/places/:id
    R->>C: placeController.update
    C->>S: placeService.update(userId, id, body)
    S->>S: 숫자 검사, 바꿀 값 검사
    S->>Repo: placeRepository.update(...)
    Repo->>DB: UPDATE places SET is_completed = $1 WHERE place_seq = $2 AND user_id = $3
    DB-->>Repo: 바뀐 행
    Repo-->>S: PlaceRow
    S-->>C: PlaceRow
    C-->>Api: { ok: true, data }
    Api-->>Ctx: PlaceRow
    Note over Ctx: 실패하면 화면을 되돌리고 토스트
```

## 앱 → 서버 (`src/module/api`)

앱에서 서버를 부르는 곳은 이 폴더 하나뿐이에요. 화면과 핸들러는 `fetch`를 직접 쓰지 않아요.

| 파일 | 역할 |
|---|---|
| `types.ts` | 서버가 주고받는 데이터 모양 (`PlaceRow`, `RouteRow`, 요청 본문) |
| `client.ts` | 서버 주소, 10초 타임아웃, `{ ok, data, message }` 처리, 네트워크 실패 시 재시도 |
| `routeApi.ts` | 동선 API: `getToday`, `createToday`, `changeStatus` |
| `placeApi.ts` | 목적지 API: `create`, `update`, `remove` |
| `placeMapper.ts` | 서버 모양(`snake_case`, 숫자 좌표) ↔ 앱 모양(`camelCase`, 문자열 좌표) 변환 |

**저장 방식**

- **추가는 서버 먼저:** 서버가 만든 `place_seq` 를 카드 `id` 로 쓰기 때문에, 응답을 받은 뒤 화면에 넣어요.
- **수정과 삭제는 화면 먼저:** 바로 반영하고 서버에 보내요. 실패하면 되돌리고 토스트를 띄워요.
- **재시도:** 조회, 수정, 삭제는 네트워크 실패 시 1번 더 보내요(두 번 보내도 결과가 같아서). 추가는 재시도하지 않아요.

## 서버 계층별 역할

| 계층 | 하는 일 | 하지 않는 일 |
|---|---|---|
| `routers` | URL 과 controller 함수 연결 | 로직 |
| `controllers` | `req.params`, `req.body` 꺼내기 → service 호출 → `success()` 응답 | SQL, 검사 |
| `services` | 입력 검사, 중복 방지, 여러 repository 조합, `HttpError` 던지기 | SQL 직접 작성 |
| `repositories` | `pool.query(sql, [값])` 실행, 결과 행 반환 | 규칙 판단 |
| `sql` | 쿼리 문자열 | 실행 |

- 에러는 어디서든 `throw new HttpError(상태코드, 메시지)` 로 던지면 `errorHandler` 가 `{ ok: false, message }` 로 응답해요.
- Express 5 는 async 함수의 에러를 자동으로 `errorHandler` 로 넘겨서, controller 에 `try/catch` 가 필요 없어요.

## 보안 원칙

- **앱이 보낸 값은 믿지 않아요.**
  - **누구인지(`user_id`)** 는 앱에서 받지 않아요. 지금은 `.env` 의 `TEST_USER_ID`, 로그인 후에는 토큰에서 꺼내요.
  - **어떤 목적지인지** 는 주소의 `:id`(`place_seq`)로 받아요.
  - **무엇을 바꿀지** 는 body 로 받고, service 에서 형식을 검사해요.
- 모든 SQL 에 `AND user_id = $n` 을 넣어서, 남의 데이터는 수정하거나 지울 수 없어요.
- 값은 SQL 에 문자열로 이어 붙이지 않고 `$1, $2` 로 넘겨요 (SQL 인젝션 방지).
- 키, 비밀번호, DB 주소는 `.env` 에만 두고 git 에 올리지 않아요.

## 확장 규칙

지금은 서버 1대 + DB 1대로 충분해요. 아래 규칙만 지키면 사용자가 늘어도 처음부터 다시 짤 필요가 없어요.

1. **서버에 상태를 저장하지 않아요.** 로그인 정보나 동선을 서버 메모리에 두지 않고 DB 나 토큰에 둬요. 그래야 서버를 여러 대로 늘릴 수 있어요.
2. **기능끼리는 service 를 통해서만 대화해요.** `routeService` 는 `placeRepository` 가 아니라 `placeService` 를 불러요.
3. **설정은 전부 `.env` 로 빼요.** 컴퓨터마다 `.env` 를 따로 두고, 템플릿은 `.env.example` 로 공유해요.
4. **주소에 버전을 붙여요.** `/api/v1/...` — 예전 버전 앱이 깨지지 않게, 큰 변경은 `v2` 로 열어요.
5. **같은 요청이 두 번 와도 결과가 같게 만들어요.** 도착 완료는 "true 로 바꾸기", 동선 생성은 "있으면 기존 것 반환", 삭제는 "없으면 `deleted: false`".
6. **외부 호출에 시간 제한을 걸어요.** 앱 → 서버 10초, DB 연결 5초.
7. **DB 연결은 풀 하나로 관리해요.** `common/db.ts` 의 `pool` 하나를 모든 repository 가 같이 써요.

### 사용자가 늘 때의 단계

| 단계 | 상황 | 하는 일 |
|---|---|---|
| 1 | 베타 | 서버 1대 + DB 1대 |
| 2 | 서버가 느려짐 | 서버 사양 올리기 |
| 3 | 서버 1대로 부족 | 같은 서버 여러 대 + 로드밸런서 (규칙 1 덕분에 그대로 가능) |
| 4 | DB 가 느려짐 | 인덱스 → 캐시(Redis) → 읽기 전용 복제 DB |
| 5 | 특정 기능만 무거움 | 그 기능만 별도 서버로 분리 (예: AI 주소 추출) |

## 실행 방법

```bash
# 서버
cd server
yarn install
copy .env.example .env      # DATABASE_URL, TEST_USER_ID 채우기
yarn dev                    # http://localhost:4000/health

# 앱 (루트에서)
yarn install
yarn start
```

- 폰에서 테스트할 때는 루트 `.env` 에 `EXPO_PUBLIC_API_URL=http://<PC 내부 IP>:4000` 을 넣어요. PC 와 폰이 같은 와이파이에 있어야 해요.

## 관련 문서

- [DB 구조](DATABASE.md)
- [개발 규칙](CONVENTIONS.md)
- [API 명세](API_DOC.md)
