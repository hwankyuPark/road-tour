import type {Request, Response} from "express";
import {placeService} from "../services/place.service";

import {success} from "../common/apiResponse";
import {env} from "../config/env";

import {PlaceCreateInput, PlaceUpdateInput} from "../types/place.types";

export const placeController={
    async insert(req: Request<{}, unknown, PlaceCreateInput>, res: Response)
    {
        const data = await placeService.insert(env.testUserId, req.body);
        res.status(201).json(success(data));
    },

    async update(req: Request<{id: string}, unknown, PlaceUpdateInput>, res: Response)
    {
        const data = await placeService.update(env.testUserId, req.params.id, req.body ?? {});
        res.json(success(data));
    },
    async delete(req: Request<{id: string}>, res: Response)
    {
        const data = await placeService.delete(env.testUserId, req.params.id);
        res.json(success(data));
    }
}