import {HttpError} from "../common/errorHandler";
import {placeRepository} from "../repositories/place.repository";
import {PLACE_UPDATABLE_COLUMNS} from "../types/place.types";
import {PlaceCreateInput, PlaceRow, PlaceUpdateInput} from "../types/place.types";

export const placeService = {
    getByRouteId(routeId: string)
    {
      return placeRepository.findByRouteId(routeId);
    },
    async insert(userId: string, input: PlaceCreateInput): Promise<PlaceRow>
    {
        // 필수값 검사
        if (!input.route_id || !input.kakao_id || !input.place_name)
            throw new HttpError(400, '동선, 카카오 id, 장소명은 꼭 필요해요');
        if (typeof input.lon !== 'number' || typeof input.lat !== 'number')
            throw new HttpError(400, '좌표(lon, lat)는 숫자여야 해요');

        // 중복 검사: 있으면 막기
        const isDuplicate = await placeRepository.existsActiveKakaoId(input.route_id, input.kakao_id);
        if (isDuplicate)
            throw new HttpError(409, '이미 추가된 장소예요');

        // 저장: 내 동선이 아니면 null
        const created = await placeRepository.insert(userId, input);
        if (!created)
            throw new HttpError(404, '동선을 찾을 수 없어요');

        return created;
    },
    async update(userId: string, placeSeq: string, input: PlaceUpdateInput):Promise<PlaceRow | null>
    {
        // :id 는 숫자여야 해요 (/places/abc 같은 요청 막기)
        if (!/^\d+$/.test(placeSeq))
            throw new HttpError(400, '목적지 번호가 올바르지 않아요');

        // 수정 가능한 값이 하나도 없으면 막기
        const hasField = PLACE_UPDATABLE_COLUMNS.some((col) => input[col] !== undefined);
        if (!hasField)
            throw new HttpError(400, '바꿀 값이 없어요');

        if (input.memo && input.memo.length > 500)
            throw new HttpError(400, '메모는 500자까지예요');

        // 저장: 내 목적지가 아니거나 없으면 null
        const updated = await placeRepository.update(userId, placeSeq, input);
        if (!updated)
            throw new HttpError(404, '목적지를 찾을 수 없어요');

        return updated;
    },
    async delete(userId: string, placeSeq: string)
    {
        if (!/^\d+$/.test(placeSeq))
            throw new HttpError(400, '목적지 번호가 올바르지 않아요');

        const deleted = await placeRepository.delete(userId, placeSeq);
        return { deleted };   // 응답이 { ok: true, data: { deleted: true } } 로 읽기 쉬워져요
    }
}