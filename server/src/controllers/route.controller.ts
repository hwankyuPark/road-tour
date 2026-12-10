import type {Request, Response} from 'express';
import {routeService} from "../services/route.service";
import {RouteStatus} from "../types/route.types";

import {success} from "../common/apiResponse";
import {env} from "../config/env";

export const routeController = {
    async getToday(_req: Request, res: Response){
        const data = await routeService.getToday(env.testUserId);
        res.json(success(data));
    },
    // POST /api/v1/routes
    async create(_req: Request, res: Response)
    {
        const data = await  routeService.insert(env.testUserId);
        res.status(201).json(success(data));
    },
    // PATCH /api/v1/routes/:id   body: { "route_status": "driving" }
    async changeStatus(req: Request<{id:string}, unknown,{route_status: RouteStatus}>, res: Response)
    {
        const data = await routeService.changeStatus(env.testUserId, req.params.id, req.body?.route_status);
        res.json(success(data));
    }
}