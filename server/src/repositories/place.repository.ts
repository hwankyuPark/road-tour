import {pool} from "../common/db";
import {placeSql} from "../sql/place.sql";
import type {PlaceRow} from "../types/place.types";

export const placeRepository = {
    async findByRouteId(routeId: string): Promise<PlaceRow[]>{
        const {rows} = await pool.query<PlaceRow>(placeSql.findByRouteId, [routeId]);
        return rows;
    }
}