// URL ↔ controller 연결만 해요. 로직은 넣지 않아요.
// 이 파일은 /api/v1/places 아래 주소를 담당해요.
import { Router } from 'express';

const router = Router();

// [직접 타이핑] 아래 주소를 controller 함수와 연결하세요
// POST   /       → 목적지 추가
// PATCH  /:id    → 메모, 장소 수정, 순서, 도착 완료 등 바꾸기
// DELETE /:id    → 목적지 삭제

export default router;
