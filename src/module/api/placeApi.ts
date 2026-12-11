
// - create(input)              POST   /places              → PlaceRow             (재시도 안 함)
// - update(placeSeq, input)    PATCH  /places/:id          → PlaceRow             (재시도 1번)
// - remove(placeSeq)           DELETE /places/:id          → { deleted: boolean } (재시도 1번)

import {apiRequest} from "./client";
import type {PlaceCreateInput, PlaceUpdateInput, PlaceRow} from "./types";

export const placeApi = {

    create(input: PlaceCreateInput){
        return apiRequest<PlaceRow>('/places', {method:'POST', body: input});
    },
    update(placeSeq: string, input: PlaceUpdateInput){
        return apiRequest<PlaceRow>(`/places/${placeSeq}`,{
            method:'PATCH',
            body: input,
            retry: 1,
        });
    },
    remove(placeSeq: string) {
        return apiRequest<{deleted: boolean}>(`/places/${placeSeq}`,{
            method: 'DELETE',
            retry: 1,
        });
    }

}