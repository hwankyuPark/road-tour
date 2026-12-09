// src/module/address/rankCandidates.ts
// 장소 후보 재정렬: GPS(내 위치) 없이 "이미 가진 정보"로 카카오 정확도순 결과를 보정한다.
//  1) 동선 중심과의 거리   : 같은 목록의 다른 목적지 좌표 평균에서 가까울수록 가산
//  2) 원문 지역명 일치      : 붙여넣은 문자 속 "전민동", "유성온천역" 등이 주소에 들어 있으면 가산
//  3) 카테고리 일치         : 원래 찾던 장소와 같은 업종이면 가산
//  4) 카카오 원래 순위      : 동점일 때 카카오 정확도순 유지
import { KakaoPlaceDocument } from './kakaoapi';

export interface GeoPoint {
    lat: number;
    lon: number;
}

export interface RankedCandidate extends KakaoPlaceDocument {
    /** 화면에 보여줄 정렬 근거 배지 (예: "동선 근처 1.2km", "전민동 일치") */
    reasons: string[];
    /** 동선 중심까지 거리(km) — 계산할 수 없으면 undefined */
    routeDistanceKm?: number;
    score: number;
}

export interface RankContext {
    /** 같은 동선에 있는 다른 목적지 좌표들 (수정 중인 장소 자신은 제외) */
    routePoints: GeoPoint[];
    /** 원문에서 뽑은 지역명 힌트 */
    regionHints: string[];
    /** 원래 찾던 장소의 카테고리 그룹 코드 (예: FD6) */
    categoryGroupCode?: string;
}

// 점수 가중치 (필요하면 여기 숫자만 조정)
const SCORE = {
    ROUTE_NEAR: 40, // 3km 이내
    ROUTE_MID: 25, // 10km 이내
    ROUTE_FAR: 10, // 30km 이내
    REGION_MATCH: 30,
    CATEGORY_MATCH: 15,
    KAKAO_RANK_STEP: 0.5, // 카카오 순위 1칸당
};

/** 두 좌표 사이 거리(km) — 하버사인 공식 */
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
    const R = 6371;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}

/** 문자열 좌표 → 숫자 좌표 (값이 없거나 잘못되면 null) */
export function toGeoPoint(lat?: string, lon?: string): GeoPoint | null {
    const la = Number(lat);
    const lo = Number(lon);
    if (!lat || !lon || !Number.isFinite(la) || !Number.isFinite(lo)) return null;
    return { lat: la, lon: lo };
}

/** 동선 중심 좌표 (좌표 평균) */
function getCentroid(points: GeoPoint[]): GeoPoint | null {
    if (points.length === 0) return null;
    const sum = points.reduce((acc, p) => ({ lat: acc.lat + p.lat, lon: acc.lon + p.lon }), { lat: 0, lon: 0 });
    return { lat: sum.lat / points.length, lon: sum.lon / points.length };
}

/**
 * 원문 텍스트에서 지역명 힌트 추출
 * "전민동", "유성온천역", "유성구", "대학로", "전민로22번길" 같은 단어를 뽑는다.
 */
export function extractRegionHints(text: string): string[] {
    const matches = text.match(/[가-힣0-9]{1,10}(?:동|역|구|군|읍|면|리|로|길|시)(?![가-힣])/g) ?? [];
    const cleaned = matches
        .map((word) => word.trim())
        // "1동", "가자역" 처럼 너무 짧거나 의미 없는 것은 제외
        .filter((word) => word.length >= 2 && !/^[0-9]+[가-힣]$/.test(word));
    return Array.from(new Set(cleaned));
}

/** 후보 목록을 점수순으로 다시 정렬 */
export function rankCandidates(candidates: KakaoPlaceDocument[], context: RankContext): RankedCandidate[] {
    const centroid = getCentroid(context.routePoints);
    const total = candidates.length;

    const ranked = candidates.map((place, kakaoIndex): RankedCandidate => {
        const reasons: string[] = [];
        let score = (total - kakaoIndex) * SCORE.KAKAO_RANK_STEP;

        // 1) 동선 중심 거리
        let routeDistanceKm: number | undefined;
        const point = toGeoPoint(place.y, place.x);
        if (centroid && point) {
            routeDistanceKm = distanceKm(centroid, point);
            if (routeDistanceKm <= 3) score += SCORE.ROUTE_NEAR;
            else if (routeDistanceKm <= 10) score += SCORE.ROUTE_MID;
            else if (routeDistanceKm <= 30) score += SCORE.ROUTE_FAR;

            if (routeDistanceKm <= 10) {
                reasons.push(`동선 근처 ${routeDistanceKm < 1 ? Math.round(routeDistanceKm * 1000) + 'm' : routeDistanceKm.toFixed(1) + 'km'}`);
            }
        }

        // 2) 원문 지역명 일치 (가장 먼저 맞는 1개만 표시)
        const address = `${place.road_address_name} ${place.address_name} ${place.place_name}`;
        const matchedHint = context.regionHints.find((hint) => address.includes(hint));
        if (matchedHint) {
            score += SCORE.REGION_MATCH;
            reasons.push(`${matchedHint} 일치`);
        }

        // 3) 카테고리 일치
        if (context.categoryGroupCode && place.category_group_code === context.categoryGroupCode) {
            score += SCORE.CATEGORY_MATCH;
        }

        return { ...place, reasons, routeDistanceKm, score };
    });

    // 점수 내림차순, 같으면 카카오 원래 순서 유지 (sort는 안정 정렬)
    return ranked.sort((a, b) => b.score - a.score);
}
