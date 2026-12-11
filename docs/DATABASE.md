# DB 구조

> PostgreSQL · 최종 수정: 2026-12-11

## 테이블 관계

```mermaid
erDiagram
    userInfo ||--o{ routes : "가진다"
    userInfo ||--o{ places : "가진다"
    userInfo ||--o| settings : "가진다"
    routes ||--o{ places : "담는다"

    userInfo {
        varchar user_id PK
        varchar user_email
        varchar user_pw
        varchar user_phone
        varchar login_token
        timestamptz add_Time
    }
    routes {
        varchar route_id PK
        varchar user_id FK
        date route_date
        varchar route_status
        timestamptz add_time
    }
    places {
        bigserial place_seq PK
        varchar route_id FK
        varchar user_id FK
        varchar kakao_id
        varchar place_name
        double lon
        double lat
        varchar memo
        boolean is_waypoint
        boolean is_completed
        int sort_order
    }
    settings {
        varchar user_id PK
        int list_sort
    }
```

- **사용자 1명 → 동선 여러 개 → 목적지 여러 개** 구조예요.
- 회원을 지우면 동선과 목적지가, 동선을 지우면 목적지가 함께 지워져요 (`ON DELETE CASCADE`).
- `settings` 는 시스템 설정용이에요.

## 테이블 상세

### `userInfo` — 사용자

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `user_id` | `VARCHAR(100)` PK | 사용자 ID |
| `user_email` | `VARCHAR(100)` | 사용자 계정 |
| `user_pw` | `VARCHAR(255)` | 비밀번호 |
| `user_phone` | `VARCHAR(32)` | 전화번호 |
| `login_token` | `VARCHAR(255)` | 로그인 토큰 |
| `add_Time` | `TIMESTAMPTZ` | 생성 시간 |

> 로그인 방식(카카오 / 이메일)이 정해지면 `user_pw`, `login_token` 은 정리할 예정이에요.

### `routes` — 동선 (하루 단위)

| 컬럼 | 타입 | 기본값 | 설명 |
|---|---|---|---|
| `route_id` | `VARCHAR(50)` PK | | 동선 ID. 예: `r_20261211_ab12` |
| `user_id` | `VARCHAR(100)` FK | | 사용자 |
| `route_date` | `DATE` | 오늘 (한국 시간) | 등록 날짜. 이 날짜가 지나면 목록에 안 나와요 |
| `route_status` | `VARCHAR(10)` | `setup` | `setup` 세팅 / `driving` 주행 / `done` 완료 |
| `add_time` | `TIMESTAMPTZ` | `NOW()` | 생성 시간 |

인덱스: `idx_routes_user_date (user_id, route_date)` — 오늘 내 동선 찾기용

### `places` — 목적지

| 컬럼 | 타입 | 기본값 | 설명 |
|---|---|---|---|
| `place_seq` | `BIGSERIAL` PK | | 목적지 고유 번호. 앱 카드의 `id` |
| `route_id` | `VARCHAR(50)` FK | | 속한 동선 |
| `kakao_id` | `VARCHAR(32)` | | 카카오 장소 ID |
| `user_id` | `VARCHAR(100)` FK | | 사용자 |
| `place_name` | `VARCHAR(200)` | | 장소명 |
| `category_group_code` | `VARCHAR(10)` | | 카테고리 그룹 코드. 예: `SC4` |
| `category_group_name` | `VARCHAR(50)` | | 카테고리 그룹명. 예: `학교` |
| `category_name` | `VARCHAR(200)` | | 상세 카테고리 |
| `address_name` | `VARCHAR(255)` | | 지번 주소 |
| `road_address_name` | `VARCHAR(255)` | | 도로명 주소 |
| `phone` | `VARCHAR(50)` | | 전화번호 |
| `place_url` | `TEXT` | | 카카오맵 URL |
| `lon` | `DOUBLE PRECISION` | | 경도 |
| `lat` | `DOUBLE PRECISION` | | 위도 |
| `memo` | `VARCHAR(500)` | | 현장 메모 |
| `search_keyword` | `VARCHAR(200)` | | 장소 수정용 원래 검색어 |
| `is_waypoint` | `BOOLEAN` | `FALSE` | 경유지 여부 |
| `is_completed` | `BOOLEAN` | `FALSE` | 도착 완료 여부 |
| `bookmark_status` | `BOOLEAN` | `FALSE` | 즐겨찾기 여부 |
| `sort_order` | `INT` | | 정렬 순서 (작은 값이 위, 추가 시 가장 작은 번호 − 1) |
| `add_time` | `TIMESTAMPTZ` | `NOW()` | 생성 시간 |

인덱스: `idx_places_route_order (route_id, sort_order)` — 동선별 목적지를 순서대로 불러오기용

### `settings` — 시스템 설정

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `user_id` | `VARCHAR(100)` PK, FK | 사용자 |
| `list_sort` | `INT` | 정렬 기준 |

## 데이터 정책

- **저장 위치는 DB 하나예요.** 기기마다 다른 로컬 저장소(AsyncStorage)는 쓰지 않아요. PC 에서 세팅한 동선을 폰에서 그대로 이어서 봐요.
- **변경할 때마다 바로 저장해요.** 도착 완료도 즉시 저장해요. 실패하면 재시도하고, 그래도 실패하면 토스트로 알려요.
- **"오늘 동선"** 은 아래 조건 중 가장 최근 것 1개예요.
  - `route_status` 가 `done` 이 아니고
  - `route_date` 가 오늘(한국 시간)이거나 `route_status` 가 `driving` (자정을 넘겨 주행 중인 경우)
- **중복 방지:** 같은 동선 안에서 도착 완료되지 않은 같은 `kakao_id` 는 다시 추가할 수 없어요 (409).
- 주행을 마친 동선(`done`)은 목록에서만 사라지고 기록은 남아요.

## 오늘 동선 조회 쿼리

```sql
SELECT route_id, user_id,
       to_char(route_date, 'YYYY-MM-DD') AS route_date,
       route_status, add_time
  FROM routes
 WHERE user_id = $1
   AND route_status <> 'done'
   AND (route_date = (NOW() AT TIME ZONE 'Asia/Seoul')::date OR route_status = 'driving')
 ORDER BY add_time DESC
 LIMIT 1;
```

## DB 계정

- 서버는 관리자 계정(`postgres`)이 아니라 **서버 전용 계정** 으로 접속해요.
- 컴퓨터마다 계정이 달라도 괜찮아요. 각 컴퓨터의 `server/.env` 에 그 컴퓨터의 계정을 넣어요.

```sql
-- 서버 전용 계정에 필요한 권한 (계정 이름은 컴퓨터마다 다를 수 있어요)
GRANT CONNECT ON DATABASE "road-tour" TO <계정>;
GRANT USAGE ON SCHEMA public TO <계정>;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO <계정>;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO <계정>;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO <계정>;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO <계정>;
```

전체 `CREATE TABLE` 문은 루트의 `sqlText.text` 에 있어요.
