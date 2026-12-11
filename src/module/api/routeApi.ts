
// - getToday()                 GET   /routes/today         → TodayRoute
// - createToday()              POST  /routes               → RouteRow
// - changeStatus(id, status)   PATCH /routes/:id           → RouteRow   body: { route_status }

import {apiRequest} from "./client";
import type {RouteRow, RouteStatus, TodayRoute} from "./types";

export const routeApi = {
    getToday()
    {
        return apiRequest<TodayRoute>('/routes/today',{retry: 1});
    },
    createToday()
    {
        return apiRequest<RouteRow>('/routes',{method: 'POST', retry: 1});
    },
    changeStatus(routeId: string, status: RouteStatus)
    {
        return apiRequest<RouteRow>(`/routes/${routeId}`,{
            method: 'PATCH',
            body: {route_status: status},
            retry: 1,
        })
    }
}