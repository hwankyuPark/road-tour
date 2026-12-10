// [직접 타이핑] DB 호출 담당
import {pool} from '../common/db';
import {routeSql} from "../sql/route.sql";
import type {RouteRow, RouteStatus } from "../types/route.types";

export const routeRepository = {
    async findToday(userId: string): Promise<RouteRow | null> {
        const {rows}= await pool.query<RouteRow>(routeSql.findToday, [userId]);
        return rows[0] ?? null;
    },
    async insert(routeId: string, userId: string):Promise<RouteRow>
    {
        const {rows} = await pool.query<RouteRow>(routeSql.insert,[routeId, userId]);
        return rows[0];
    },
    async updateStatus(userId:string, routeId:string, status: RouteStatus): Promise<RouteRow | null>
    {
        const {rows} = await pool.query<RouteRow>(routeSql.updateStatus,[status, routeId, userId]);
        return rows[0] ?? null;
    }
}