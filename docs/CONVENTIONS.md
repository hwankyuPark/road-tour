# 개발 규칙

> 최종 수정: 2026-12-11

## 코드

### 앱

- **로직은 `context/homeContext.ts`** 에 모아요. 화면 컴포넌트에는 UI 만 둬요.
- **props 를 여러 단계로 넘기지 않아요.** Provider 와 `useHome()` (`hooks/useHomeRoute.tsx`) 로 필요한 곳에서 꺼내 써요.
- **서버 호출은 `module/api` 에서만** 해요. 화면과 핸들러에서 `fetch` 를 직접 쓰지 않아요.
- 서버 필드 이름(`place_name` 등)은 `placeMapper.ts` 에서만 다뤄요.

### 서버

- **controller → service → repository** 순서로만 불러요. controller 가 repository 를 직접 부르지 않아요.
- **검사와 규칙은 service** 에, **SQL 은 `sql/`** 에, **실행은 repository** 에 둬요.
- 실패는 `throw new HttpError(상태코드, '메시지')` 로 던져요.
- 모든 쿼리에 `user_id` 조건을 넣고, 값은 `$1, $2` 로 넘겨요.
- 기능(테이블)끼리는 service 를 통해서만 대화해요.

### 공통

- 확장자: JSX 가 있으면 `.tsx`, 없으면 `.ts`.
- 이름: 앱은 `camelCase`, DB 와 API 필드는 `snake_case`.
- 패키지는 `yarn` 으로 설치해요.
- 저장한 뒤 타입 검사를 먼저 돌려요.
  ```bash
  cd server && yarn typecheck
  ```

## 환경 설정 (`.env`)

- `.env` 는 git 에 올리지 않아요. 컴퓨터마다 따로 만들어요.
- 새 컴퓨터에서는 `.env.example` 을 복사해서 그 컴퓨터의 값을 넣어요.
- `.env` 를 바꾸면 서버나 Expo 를 재시작해야 반영돼요.

| 파일 | 값 |
|---|---|
| 루트 `.env` | `EXPO_PUBLIC_KAKAO_REST_KEY`, `EXPO_PUBLIC_OPENAI_API_KEY`, `EXPO_PUBLIC_API_URL` 등 |
| `server/.env` | `PORT`, `DATABASE_URL`, `TEST_USER_ID` |

## API

- 주소에 버전을 붙여요: `/api/v1/...`
- 응답은 항상 `{ ok: true, data }` 또는 `{ ok: false, message }`.
- API 를 바꾸거나 추가하면 [`docs/API_DOC.md`](API_DOC.md) 와 `src/module/api/types.ts` 도 같이 고쳐요.

## 커밋 메시지

[Conventional Commits](https://www.conventionalcommits.org/ko/) 형식을 써요.

```
타입(범위): 무엇을 했는지 한 줄 요약

(선택) 왜 했는지, 자세한 내용
```

| 타입 | 언제 |
|---|---|
| `feat` | 새 기능 |
| `fix` | 버그 수정 |
| `refactor` | 동작은 같고 구조만 개선 |
| `style` | 포맷, 들여쓰기 (UI 스타일 아님) |
| `docs` | 문서, 주석 |
| `test` | 테스트 |
| `chore` | 설정, 패키지 등 |
| `perf` | 성능 개선 |

범위: `app`, `server`, `db`, `docs` (앱 안에서 더 나누려면 `card`, `home` 등)

```
feat(server): 목적지 추가/수정/삭제 API 추가
fix(server): route.router default export 누락 수정
docs: 프로젝트 구조 문서 추가
chore(server): express, pg 패키지 설치
```

- 한 커밋에는 한 가지 일만 담아요.
- 요약은 50자 안쪽으로, 한글로 써도 돼요.
- 본문은 한 줄 띄우고 써요. WebStorm 커밋 창에서는 Enter 로 줄을 바꿔요 (`\r` 을 직접 쓰지 않아요).
