# 로드투어 서버 API 명세

> 기준 버전: `v1` · 최종 수정: 2026-12-11

## 공통

### 기본 주소

| 환경 | Base URL |
|---|---|
| 로컬 | `http://localhost:4000/api/v1` |

### 인증

- 현재는 로그인 기능이 없어서 서버가 `.env`의 `TEST_USER_ID`로 사용자를 고정해요.
- 로그인을 붙이면 요청 헤더에 토큰을 보내고, 서버가 토큰에서 사용자를 꺼내요.
  ```
  Authorization: Bearer <로그인 토큰>
  ```
- **사용자 ID는 앱이 보내지 않아요.** 모든 조회, 수정, 삭제는 서버가 정한 사용자의 데이터에만 적용돼요.

### 요청 형식

- `POST`와 `PATCH`는 JSON 본문을 보내고, 헤더에 `Content-Type: application/json`을 넣어요.
- 필드 이름은 DB 컬럼과 같은 `snake_case`를 써요.

### 응답 형식

모든 응답은 아래 두 가지 모양 중 하나예요.

```json
// 성공
{ "ok": true, "data": { ... } }

// 실패
{ "ok": false, "message": "이미 추가된 장소예요" }
```

### 상태 코드

| 코드 | 의미 | 언제 |
|---|---|---|
| `200` | 성공 | 조회, 수정, 삭제 |
| `201` | 생성됨 | 동선 생성, 목적지 추가 |
| `400` | 잘못된 요청 | 필수값 누락, 형식 오류, 바꿀 값 없음 |
| `404` | 찾을 수 없음 | 없는 동선/목적지, 또는 내 것이 아님 |
| `409` | 충돌 | 같은 동선에 미완료 상태로 같은 장소가 이미 있음 |
| `500` | 서버 오류 | 예상하지 못한 오류 |

---

## API 목록

| 메서드 | 경로 | 설명 |
|---|---|---|
| `GET` | `/health` | 서버 상태 확인 (`/api/v1` 없이) |
| `GET` | `/routes/today` | 오늘 동선 + 목적지 목록 |
| `POST` | `/routes` | 오늘 동선 만들기 (있으면 기존 것 반환) |
| `PATCH` | `/routes/:id` | 동선 상태 변경 |
| `POST` | `/places` | 목적지 추가 |
| `PATCH` | `/places/:id` | 목적지 수정 (메모, 도착 완료, 장소 수정, 순서 등) |
| `DELETE` | `/places/:id` | 목적지 삭제 |

---

## 데이터 모델

### Route (동선)

| 필드 | 타입 | 설명 |
|---|---|---|
| `route_id` | string | 동선 ID. 예: `r_20261210_ab12` |
| `user_id` | string | 사용자 ID |
| `route_date` | string | 등록 날짜 `YYYY-MM-DD` (한국 시간) |
| `route_status` | `setup` \| `driving` \| `done` | 세팅 / 주행 중 / 완료 |
| `add_time` | string (ISO 8601) | 생성 시간 |

### Place (목적지)

| 필드 | 타입 | 필수 (추가 시) | 수정 가능 | 설명 |
|---|---|:---:|:---:|---|
| `place_seq` | string | | | 목적지 고유 번호 (숫자 문자열) |
| `route_id` | string | ✅ | | 속한 동선 ID |
| `user_id` | string | | | 사용자 ID (서버가 넣음) |
| `kakao_id` | string | ✅ | ✅ | 카카오 장소 ID |
| `place_name` | string | ✅ | ✅ | 장소명 |
| `lon` | number | ✅ | ✅ | 경도 |
| `lat` | number | ✅ | ✅ | 위도 |
| `category_group_code` | string \| null | | ✅ | 카테고리 그룹 코드. 예: `SC4` |
| `category_group_name` | string \| null | | ✅ | 카테고리 그룹명. 예: `학교` |
| `category_name` | string \| null | | ✅ | 상세 카테고리 |
| `address_name` | string \| null | | ✅ | 지번 주소 |
| `road_address_name` | string \| null | | ✅ | 도로명 주소 |
| `phone` | string \| null | | ✅ | 전화번호 |
| `place_url` | string \| null | | ✅ | 카카오맵 URL |
| `memo` | string \| null | | ✅ | 현장 메모 (최대 500자) |
| `search_keyword` | string \| null | | ✅ | 장소 수정용 원래 검색어 |
| `is_waypoint` | boolean | | ✅ | 경유지 여부 (기본 `false`) |
| `is_completed` | boolean | | ✅ | 도착 완료 여부 (기본 `false`) |
| `bookmark_status` | boolean | | | 즐겨찾기 여부 |
| `sort_order` | number \| null | | ✅ | 정렬 순서 (추가 시 자동으로 맨 앞, 작은 값이 위) |
| `add_time` | string (ISO 8601) | | | 생성 시간 |

---

## Routes

### `GET /routes/today` — 오늘 동선 불러오기

앱을 켤 때 부르는 API예요. 아래 조건에 맞는 동선 중 가장 최근 것 1개와 그 목적지 목록을 돌려줘요.

- `route_status`가 `done`이 아니고
- 등록 날짜가 오늘(한국 시간)이거나, 상태가 `driving`인 동선

**응답 `200`**

```json
{
  "ok": true,
  "data": {
    "route": {
      "route_id": "r_20261211_ab12",
      "user_id": "test_user",
      "route_date": "2026-12-11",
      "route_status": "setup",
      "add_time": "2026-12-11T01:20:00.000Z"
    },
    "places": [
      {
        "place_seq": "1",
        "route_id": "r_20261211_ab12",
        "kakao_id": "12520707",
        "place_name": "충남대학교",
        "lon": 127.3468,
        "lat": 36.3688,
        "memo": null,
        "is_waypoint": false,
        "is_completed": false,
        "sort_order": 1
      }
    ]
  }
}
```

> `places`의 각 항목은 [Place](#place-목적지)의 모든 필드를 담아요. 위 예시는 일부만 적었어요.

오늘 동선이 없으면:

```json
{ "ok": true, "data": { "route": null, "places": [] } }
```

---

### `POST /routes` — 오늘 동선 만들기

오늘 동선이 이미 있으면 새로 만들지 않고 기존 동선을 돌려줘요. 두 번 불러도 동선은 1개만 생겨요.

**요청 본문:** 없음

**응답 `201`**

```json
{
  "ok": true,
  "data": {
    "route_id": "r_20261211_ab12",
    "user_id": "test_user",
    "route_date": "2026-12-11",
    "route_status": "setup",
    "add_time": "2026-12-11T01:20:00.000Z"
  }
}
```

---

### `PATCH /routes/:id` — 동선 상태 변경

| 경로 파라미터 | 설명 |
|---|---|
| `id` | `route_id` |

**요청 본문**

```json
{ "route_status": "driving" }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|:---:|---|
| `route_status` | `setup` \| `driving` \| `done` | ✅ | 주행 시작은 `driving`, 주행 종료는 `done` |

**응답 `200`:** 바뀐 [Route](#route-동선)

**오류**

| 코드 | message |
|---|---|
| `400` | 상태는 setup, driving, done 중 하나예요 |
| `404` | 동선을 찾을 수 없어요 |

> `done`으로 바꾼 동선은 `GET /routes/today`에 더 이상 나오지 않아요. 기록은 DB에 남아요.

---

## Places

### `POST /places` — 목적지 추가

새 목적지는 목록 **맨 위** 에 들어가요. 순서(`sort_order`)는 그 동선의 가장 작은 번호보다 1 작은 값으로 자동으로 정해져요 (첫 목적지는 `0`, 그다음 `-1`, `-2` ...).

> 여러 곳을 한 번에 추가할 때는 화면에 보일 순서의 **반대로** 보내야 해요. A, B, C 순서로 보이게 하려면 C → B → A 순서로 하나씩 저장해요.

**요청 본문**

```json
{
  "route_id": "r_20261211_ab12",
  "kakao_id": "12520707",
  "place_name": "충남대학교",
  "lon": 127.3468,
  "lat": 36.3688,
  "category_group_code": "SC4",
  "category_group_name": "학교",
  "category_name": "교육,학문 > 학교 > 대학교",
  "address_name": "대전 유성구 궁동 220",
  "road_address_name": "대전 유성구 대학로 99",
  "phone": "042-821-5114",
  "place_url": "http://place.map.kakao.com/12520707",
  "memo": "정문 앞",
  "search_keyword": "충남대",
  "is_waypoint": false
}
```

필수: `route_id`, `kakao_id`, `place_name`, `lon`, `lat`. 나머지는 생략할 수 있어요.

**응답 `201`:** 추가된 [Place](#place-목적지)

**오류**

| 코드 | message |
|---|---|
| `400` | 동선, 카카오 id, 장소명은 꼭 필요해요 |
| `400` | 좌표(lon, lat)는 숫자여야 해요 |
| `404` | 동선을 찾을 수 없어요 (없는 동선이거나 내 동선이 아님) |
| `409` | 이미 추가된 장소예요 (같은 동선에 미완료 상태로 같은 `kakao_id`가 있음) |

---

### `PATCH /places/:id` — 목적지 수정

바꿀 필드만 보내요. 앱의 여러 동작을 이 API 하나로 처리해요.

| 경로 파라미터 | 설명 |
|---|---|
| `id` | `place_seq` (숫자) |

**요청 예시**

```json
// 도착 완료 (여러 번 보내도 결과가 같아요)
{ "is_completed": true }

// 메모 수정
{ "memo": "공동현관 #1234" }

// 경유지로 지정
{ "is_waypoint": true }

// 순서 변경
{ "sort_order": 3 }

// 장소 수정 (다른 장소로 교체, 메모와 순서는 그대로)
{
  "kakao_id": "8257462",
  "place_name": "대전역",
  "lon": 127.4346,
  "lat": 36.3326,
  "address_name": "대전 동구 정동 1-1",
  "road_address_name": "대전 동구 중앙로 215",
  "category_group_code": "SW8",
  "category_group_name": "지하철역",
  "category_name": "교통,수송 > 기차,철도 > 기차역",
  "phone": "1544-7788",
  "place_url": "http://place.map.kakao.com/8257462"
}
```

수정 가능한 필드는 [Place](#place-목적지) 표의 "수정 가능" 열을 보세요. 그 밖의 필드는 보내도 무시돼요.

**응답 `200`:** 바뀐 [Place](#place-목적지)

**오류**

| 코드 | message |
|---|---|
| `400` | 목적지 번호가 올바르지 않아요 |
| `400` | 바꿀 값이 없어요 |
| `400` | 메모는 500자까지예요 |
| `404` | 목적지를 찾을 수 없어요 (없는 목적지이거나 내 것이 아님) |

---

### `DELETE /places/:id` — 목적지 삭제

| 경로 파라미터 | 설명 |
|---|---|
| `id` | `place_seq` (숫자) |

**응답 `200`**

```json
{ "ok": true, "data": { "deleted": true } }
```

이미 지워졌거나 없는 목적지면 오류 대신 `"deleted": false`를 돌려줘요. 재시도해도 안전해요.

**오류**

| 코드 | message |
|---|---|
| `400` | 목적지 번호가 올바르지 않아요 |

---

## 앱 동작별 호출 순서

| 앱 동작 | 호출 |
|---|---|
| 앱 실행 | `GET /routes/today` |
| 첫 목적지 추가 | `POST /routes` → `POST /places` |
| 목적지 추가 (동선 있음) | `POST /places` |
| 메모 / 장소 수정 / 경유지 / 순서 | `PATCH /places/:id` |
| 카드 삭제 | `DELETE /places/:id` |
| 주행 시작 | `PATCH /routes/:id` `{ "route_status": "driving" }` |
| 도착 완료 | `PATCH /places/:id` `{ "is_completed": true }` |
| 주행 종료 | `PATCH /routes/:id` `{ "route_status": "done" }` |

## 예정

- 로그인 (`Authorization` 헤더, 토큰으로 사용자 확인)
- 순서 일괄 변경 `PATCH /places/reorder` (드래그로 여러 줄을 한 번에)
- 지난 동선 조회 `GET /routes/:id`
