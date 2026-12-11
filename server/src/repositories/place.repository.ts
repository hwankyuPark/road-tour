import {pool} from "../common/db";
import {placeSql} from "../sql/place.sql";
import {PLACE_UPDATABLE_COLUMNS, PlaceUpdateInput} from "../types/place.types";
import type {PlaceCreateInput, PlaceUpdatableColumn,PlaceRow} from "../types/place.types";

export const placeRepository = {
    async findByRouteId(routeId: string): Promise<PlaceRow[]>{
        const {rows} = await pool.query<PlaceRow>(placeSql.findByRouteId, [routeId]);
        return rows;
    },

    // 중복확인
    async existsActiveKakaoId(routeId: string, kakaoId: string):Promise<boolean>
    {
        const {rowCount} = await pool.query(placeSql.existsActiveKakaoId,[routeId, kakaoId]);
        return (rowCount ?? 0) > 0;
    },
    // 추가
    async insert (userId:string, input : PlaceCreateInput):Promise<PlaceRow | null>
    {
        const {rows} = await pool.query<PlaceRow>(placeSql.insert, [
            input.route_id, userId, input.kakao_id, input.place_name,                                    // $1 ~ $4
            input.category_group_code ?? null, input.category_group_name ?? null, input.category_name ?? null, // $5 ~ $7
            input.address_name ?? null, input.road_address_name ?? null, input.phone ?? null, input.place_url ?? null, // $8 ~ $11
            input.lon, input.lat, input.memo ?? null, input.search_keyword ?? null, input.is_waypoint ?? false,  // $12 ~ $16
        ]);
        return rows[0] ?? null;
    },

    // update
    async update(userId: string, placeSeq: string, input: PlaceUpdateInput):Promise<PlaceRow | null>
    {
        const columns = PLACE_UPDATABLE_COLUMNS.filter((col) => input[col] !== undefined);
        const value  = columns.map((col) => input[col]);
        const {rows} = await pool.query<PlaceRow>(placeSql.buildUpdate(columns),[...value, placeSeq, userId]);

        return rows[0] ?? null
    },
    // 삭제
    async delete(userId: string, placeSeq: string): Promise<boolean>
    {
        const {rowCount} = await pool.query(placeSql.delete,[placeSeq, userId]);
        return (rowCount ?? 0) > 0;
    }
}