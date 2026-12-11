import type {PlaceUpdatableColumn} from "../types/place.types";

export const placeSql = {
    // 동선 하나의 목적지 전체를 순서대로
    findByRouteId: `
        SELECT *
        FROM places
        WHERE route_id = $1
        ORDER BY sort_order, place_seq
    `,

    // 중복확인 - 같은 동선에 아직 도착 안 한 장소있는지 확인
    existsActiveKakaoId:`
        SELECT 1
        FROM places
        WHERE route_id = $1 AND kakao_id = $2 AND is_completed = FALSE
        LIMIT 1
    `,

    // 목적지 추가 - 내 동선일 때만 저장, 순서는 맨앞 (가장 작은 번호 - 1)
    insert: `
        INSERT INTO places (
            route_id, user_id, kakao_id, place_name,
            category_group_code, category_group_name, category_name,
            address_name, road_address_name, phone, place_url,
            lon, lat, memo, search_keyword, is_waypoint, sort_order
        )
        SELECT r.route_id, r.user_id, $3, $4,
               $5, $6, $7,
               $8, $9, $10, $11,
               $12, $13, $14, $15, $16,
               COALESCE((SELECT MIN(p.sort_order) FROM places p WHERE p.route_id = r.route_id), 1) - 1
        FROM routes r
        WHERE r.route_id = $1 AND r.user_id = $2
        RETURNING *
    `,

    //수정: 보낸 컬럼만 SET 에 넣는 쿼리를 만들어 줘요 (문자열이 아니라 함수)
    buildUpdate(columns: PlaceUpdatableColumn[]) {
        const sets = columns.map((col, i) => `${col} = $${i + 1}`).join(', ');
        const n = columns.length;
        return `UPDATE places SET ${sets} WHERE place_seq = $${n + 1} AND user_id = $${n + 2} RETURNING *`;
    },

    // 삭제: 내 목적지일 때만
    delete: `
        DELETE FROM places
        WHERE place_seq = $1 AND user_id = $2
        RETURNING place_seq
    `,
}