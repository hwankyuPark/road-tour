// src/module/address/kakaoapi.tsx
import { Platform } from 'react-native';

const KAKAO_KEY = process.env.EXPO_PUBLIC_KAKAO_REST_KEY;
const CORS_PROXY_KEY = process.env.EXPO_PUBLIC_CORS_PROXY_KEY;

// 카카오 API 공통 응답 타입 (아까 보신 JSON 구조 그대로!)
export interface KakaoPlaceDocument {
    id: string;
    place_name: string;
    category_group_code: string;
    category_group_name: string;
    category_name: string;
    address_name: string;
    road_address_name: string;
    phone: string;
    place_url: string;
    x: string;        // 경도 (lon)
    y: string;        // 위도 (lat)
    distance: string; // 중심 좌표로부터의 거리(m)
}

// 공통 fetch 헬퍼 웹 cors, 헤더 중복제거
async function fetchKakaoLocal(targetUrl: string ): Promise<KakaoPlaceDocument[]>
{
    const requestUrl = Platform.OS === 'web'
        ? `https://corsproxy.io/?key=${CORS_PROXY_KEY}&url=${encodeURIComponent(targetUrl)}`
        : targetUrl;

    const response = await fetch(requestUrl, {
        method: 'GET',
        headers: {
            Authorization: `KakaoAK ${KAKAO_KEY}`,
        },
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error(`[카카오 API 에러 상세] status: ${response.status}`, errorText);
        return [];
    }

    const data = await response.json();
    return Array.isArray(data.documents) ? data.documents : [];
}

// 1) 키워드 검색 (기존 기능)
export async function searchKakaoKeyword(keyword: string): Promise<KakaoPlaceDocument | null> {
    if (!keyword?.trim()) return null;

    try {
        const targetUrl = `https://dapi.kakao.com/v2/local/search/keyword.json?query=${encodeURIComponent(keyword.trim())}`;
        const docs = await fetchKakaoLocal(targetUrl);
        return docs[0] || null;
    } catch (err) {
        console.error('카카오 로컬 API 요청 실패:', err);
        return null;
    }
}

// 1-2) 키워드 검색 후보 여러 개 (장소 수정 시트용, 카카오 정확도순)
export async function searchKakaoCandidates(keyword: string, size = 15): Promise<KakaoPlaceDocument[]> {
    if (!keyword?.trim()) return [];

    try {
        const targetUrl =
            `https://dapi.kakao.com/v2/local/search/keyword.json` +
            `?query=${encodeURIComponent(keyword.trim())}` +
            `&sort=accuracy` +
            `&size=${Math.min(Math.max(size, 1), 15)}`;
        return await fetchKakaoLocal(targetUrl);
    } catch (err) {
        console.error('카카오 후보 검색 실패:', err);
        return [];
    }
}

// 2) 좌표 기준 카테고리 주변 검색
export async function searchKakaoCategory(
    categoryCode: string,
    x: string,
    y: string,
    radius = 1500
): Promise<KakaoPlaceDocument[]>
{
    if(!categoryCode || !x || !y)
        return [];

    try {
        const targetUrl =
            `https://dapi.kakao.com/v2/local/search/category.json` +
            `?category_group_code=${encodeURIComponent(categoryCode)}` +
            `&x=${encodeURIComponent(x)}` +
            `&y=${encodeURIComponent(y)}` +
            `&radius=${radius}` +
            `&sort=distance`;

        return await fetchKakaoLocal(targetUrl);
    } catch (err) {
        console.error('카카오 카테고리 API 요청 실패:', err);
        return [];
    }
}