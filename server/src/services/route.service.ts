import { randomBytes } from 'node:crypto';
import { HttpError } from '../common/errorHandler';
import type { RouteStatus } from '../types/route.types';

import {routeRepository} from "../repositories/route.repository";
import {placeService} from "./place.service";   // placeRepository import 대신

// 허용하는 상태값
const ROUTE_STATUSES: RouteStatus[] = ['setup', 'driving', 'done'];

// 동선 ID 만들기: r_20261210_ab12 (한국 날짜 + 랜덤 4자리)
function makeRouteId() {
    const today = new Date()
        .toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })   // '2026-12-10'
        .replaceAll('-', '');                                        // '20261210'
    const random = randomBytes(2).toString('hex');                 // 'ab12'
    return `r_${today}_${random}`;
}

export const routeService = {
    async getToday(userId: string){
        const route = await routeRepository.findToday(userId);
        if(!route)
            return {route: null, place:[]};

        const places = await placeService.getByRouteId(route.route_id);
        return {route, places};
    },
    async insert(userId: string )
    {
        const existing = await routeRepository.findToday(userId);
        if(existing)
            return existing;

        return routeRepository.insert(makeRouteId(), userId);
    },

    async changeStatus(userId: string, routeId:string, status: RouteStatus)
    {
        if(!ROUTE_STATUSES.includes(status))
            throw new HttpError(400, '상태는 setup, driving, done 중 하나예요');

        const updated = await routeRepository.updateStatus(userId, routeId, status);
        if(!updated)
            throw new HttpError(404, '동선을 찾을수 없어요');

        return updated
    }
}