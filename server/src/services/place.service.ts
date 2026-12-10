import {placeRepository} from "../repositories/place.repository";

export const placeService = {
    getByRouteId(routeId: string)
    {
      return placeRepository.findByRouteId(routeId);
    },
}