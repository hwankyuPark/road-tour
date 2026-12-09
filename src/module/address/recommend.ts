import {NearbyFacility} from '../../components/card/searchCard';
import {KakaoPlaceDocument, searchKakaoCategory} from './kakaoapi';

const CATEGORY_RECOMMAND_MAP : Record<string, string> =
{
    HP8: 'PM9', // 병원 -> 약국
    FD6: 'CE7', // 음식점 -> 카페
    AT4: 'CE7', // 관광명소 -> 카페
    CT1: 'CE7', // 문화시설 -> 카페
    SC4: 'CE7', // 학교 -> 카페
    PO3: 'BK9', // 공공기관 -> 은행
    CE7: 'CS2', // 카페 -> 편의점
    AD5: 'CS2', // 숙박 -> 편의점
    PM9: 'CS2', // 약국 -> 편의점
}

// 조회할 카테고리 코드 목록만들기 (필수: 주차장 PK6 + 주유소 OL7 + 카테고리 맞춤 1개)
function getRecommendCodes(myCategoryCode?: string,  aiRecommendCode?: string): string[]
{
    const baseCodes = ['PK6', 'OL7']; // 필수: 주차장, 주유소
    const extraCode = aiRecommendCode || (myCategoryCode ? CATEGORY_RECOMMAND_MAP[myCategoryCode] : undefined);
    const combined  = extraCode? [...baseCodes, extraCode] : baseCodes;

    // 중복 제거 + 목적지 자체가 주차장/주유소라면 자기 자신은 제외
    return Array.from(new Set(combined)).filter((code) => code !== myCategoryCode);
}

// 목적지 1개에 대한 주변 추천 경유지 목록 가져오기
export async function fetchNearbyRecommendations(
    place: KakaoPlaceDocument,
): Promise<NearbyFacility[]> {
    const targetCodes = getRecommendCodes(place.category_group_code);

    // 주차장, 주유소, 맞춤 카테고리를 동시에(병렬) 요청
    const resultsByCategory = await Promise.all(
        targetCodes.map((code) => searchKakaoCategory(code, place.x, place.y, 1500))
    );

    const nearbyList: NearbyFacility[] = [];

    for (const docs of resultsByCategory) {
        // 목적지 본인 제외하고 가장 가까운 1개 선택
        const nearest = docs.find((doc) => doc.id !== place.id);
        if (!nearest) continue;

        nearbyList.push({
            id: `${place.id}_${nearest.id}`,
            name: nearest.place_name,
            badge: nearest.category_group_name || '추천',
            distanceText: formatDistance(nearest.distance),
            isOnWay: false, // 목적지 기준 검색이므로 일단 false (🟡 목적지 인근)
            roadAddress: nearest.road_address_name || nearest.address_name,
            lat: nearest.y,
            lon: nearest.x,
        });
    }

    return nearbyList;
}

// 거리 표기 정리(예: "320" -> "320m", "1450" -> "1.5km")
function formatDistance(distanceMeters: string): string
{
    const meters = Number(distanceMeters);
    if (!distanceMeters || Number.isNaN(meters)) return '목적지 인근';
    if (meters >= 1000) return `${(meters / 1000).toFixed(1)}km`;
    return `${meters}m`;
}
