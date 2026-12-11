// 서버 모양(PlaceRow, snake_case) <-> 앱 모양(AddressItem, camelCase) 변환
// 변환은 여기서만 해요. 핸들러에서 서버 필드 이름(place_name 등)을 직접 쓰지 않게요.
import type { AddressItem } from '../../components/card/searchCard';
import type { KakaoPlaceDocument } from '../address/kakaoapi';
import type { PlaceCreateInput, PlaceRow, PlaceUpdateInput } from './types';

// 서버에서 받은 목적지 → 카드 하나
export function toAddressItem(row: PlaceRow): AddressItem {
    return {
        id: row.place_seq,                 // DB 고유 번호가 카드 id 가 돼요
        kakaoId: row.kakao_id,
        title: row.place_name,
        placeName: row.place_name,
        roadAddress: row.road_address_name || row.address_name || '',
        addressName: row.address_name ?? undefined,
        lon: String(row.lon),              // 앱은 카카오 형식이라 좌표가 문자열이에요
        lat: String(row.lat),
        phone: row.phone ?? undefined,
        placeUrl: row.place_url ?? undefined,
        categoryGroupCode: row.category_group_code ?? undefined,
        categoryGroupName: row.category_group_name ?? undefined,
        categoryName: row.category_name ?? undefined,
        memo: row.memo ?? undefined,
        searchKeyword: row.search_keyword ?? undefined,
        isWayPoint: row.is_waypoint,
        isCompleted: row.is_completed,
        // DB 에 없는 값: 주변 추천은 불러온 뒤 다시 계산해요
        nearbyList: [],
    };
}

// 카드 하나 → 목적지 추가 요청
export function toCreateInput(routeId: string, item: AddressItem): PlaceCreateInput {
    return {
        route_id: routeId,
        kakao_id: item.kakaoId ?? item.id,
        place_name: item.placeName || item.title,
        lon: Number(item.lon),
        lat: Number(item.lat),
        category_group_code: item.categoryGroupCode ?? null,
        category_group_name: item.categoryGroupName ?? null,
        category_name: item.categoryName ?? null,
        address_name: item.addressName ?? null,
        road_address_name: item.roadAddress || null,
        phone: item.phone ?? null,
        place_url: item.placeUrl ?? null,
        memo: item.memo ?? null,
        search_keyword: item.searchKeyword ?? null,
        is_waypoint: item.isWayPoint ?? false,
    };
}

// 장소 수정(다른 후보로 교체) → 수정 요청
export function toReplaceInput(candidate: KakaoPlaceDocument, searchKeyword?: string): PlaceUpdateInput {
    return {
        kakao_id: candidate.id,
        place_name: candidate.place_name,
        lon: Number(candidate.x),
        lat: Number(candidate.y),
        category_group_code: candidate.category_group_code || null,
        category_group_name: candidate.category_group_name || null,
        category_name: candidate.category_name || null,
        address_name: candidate.address_name || null,
        road_address_name: candidate.road_address_name || null,
        phone: candidate.phone || null,
        place_url: candidate.place_url || null,
        search_keyword: searchKeyword ?? null,
    };
}

// 카드 → 주변 추천 계산용 (fetchNearbyRecommendations 는 카카오 형식을 받아요)
export function toKakaoDocument(item: AddressItem): KakaoPlaceDocument {
    return {
        id: item.kakaoId ?? item.id,
        place_name: item.placeName || item.title,
        category_group_code: item.categoryGroupCode ?? '',
        category_group_name: item.categoryGroupName ?? '',
        category_name: item.categoryName ?? '',
        address_name: item.addressName ?? '',
        road_address_name: item.roadAddress,
        phone: item.phone ?? '',
        place_url: item.placeUrl ?? '',
        x: item.lon ?? '',
        y: item.lat ?? '',
        distance: '',
    };
}
