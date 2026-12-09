import { searchKakaoKeyword } from "@/module/address/kakaoapi";
import { fetchNearbyRecommendations } from "@/module/address/recommend";
import { NearbyFacility } from "@/components/card/searchCard";

const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY;

interface ParsedPlaceItem {
    name: string;
    recommend?: string;
}

const ALLOWED_RECOMMEND_CODES = new Set(['PM9', 'BK9', 'CE7', 'CS2', 'FD6', 'CT1', 'AT4']);

export interface FinalDestination {
    id: string;
    kakaoId: string;
    title: string;
    roadAddress: string;
    addressName?: string;
    placeName: string;
    lat: string;
    lon: string;
    phone?: string;
    placeUrl?: string;
    categoryGroupCode?: string;
    categoryGroupName?: string;
    categoryName?: string;
    distance: string;
    nearbyList?: NearbyFacility[];
    searchKeyword?: string;
}

export async function addressFilter(rawText: string): Promise<FinalDestination[] | null> {
    console.log("[원문] : " + rawText);
    if (!rawText.trim()) return null;

    try {
        const response = await fetch(`https://api.openai.com/v1/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-type': 'application/json',
                'Authorization': `Bearer ${OPENAI_API_KEY}`,
            },
            body: JSON.stringify({
                model: 'gpt-4o-mini',
                temperature: 0,
                response_format: { type: "json_object" },
                messages: [
                    {
                        role: 'system',
                        content: `너는 한국어 비정형 문장(카톡/문자)에서 장소 키워드를 정제하고, 각 장소에 어울리는 주변 추천 시설 카테고리 1개를 함께 고르는 엔진이다.

[수정 및 추출 규칙]
1. 지역명+상호명 조합에서 오타가 의심되면 발음이나 글자가 비슷한 유명 상호로 적극 추측하여 교정한다.
2. 약칭이나 브랜드 줄임말("이비가" -> "이비가짬뽕", "스벅" -> "스타벅스")은 지도 검색에 유리한 유명 정식 상호로 보정한다.
3. 인사말, 시간, 공동현관 비밀번호, 오라는 명령어("와라", "오세요" 등), 단순 위치 상태 문구, 방문/약속 제안 문구는 완전히 삭제하고 장소/주소 명칭만 남긴다.
4. 특수문자나 쉼표는 지우고, 하나의 장소 내부 정보만 띄어쓰기로 연결한다.
5. 문장에 여러 장소가 나열된 경우 방문 순서대로 각각 분리하여 JSON 배열("places")에 담는다.
6. 장소나 주소에 관한 정보가 아예 없는 일반 대화일 때만 빈 배열 {"places": []} 로 응답한다.

[추천 카테고리("recommend") 선택 규칙]
- 각 장소마다 목적지에 들르기 전후로 함께 가기 좋은 카테고리 코드 1개를 아래 목록 중에서만 정확히 고른다. (주차장 PK6, 주유소 OL7은 기본 포함이므로 제외)
- 허용 코드:
  * PM9 (약국): 병원, 의원, 치과, 한의원 등
  * BK9 (은행): 결혼식장, 예식장, 웨딩홀, 장례식장, 공공기관(주민센터/구청), 법원 등
  * CE7 (카페): 음식점, 관광지, 공원, 문화시설, 학교, 쇼핑몰 등
  * FD6 (음식점): 카페, 관광지, 숙박시설 등 식사하기 좋은 곳
  * CS2 (편의점): 위 항목에 해당하지 않거나 일반 건물/회사/아파트 등 애매한 모든 장소

[입출력 예시 - 반드시 아래 JSON 양식을 따른다]
- 입력: "이비가 시청점으로와ㅓ"
  출력: {"places": [{"name": "이비가짬뽕 시청점", "recommend": "CE7"}]}
- 입력: "내일 유성컨벤션웨딩홀 12시야"
  출력: {"places": [{"name": "유성컨벤션웨딩홀", "recommend": "BK9"}]}
- 입력: "오늘 전민동 광세족발(공동현관 #1234) 갔다가 충남대병원 들러서 유성온천역 스벅 가자!"
  출력: {"places": [{"name": "전민동 광세족발", "recommend": "CE7"}, {"name": "충남대병원", "recommend": "PM9"}, {"name": "유성온천역 스타벅스", "recommend": "CS2"}]}
- 입력: "오늘 저녁에 뭐먹을까?"
  출력: {"places": []}`,
                    },
                    {
                        role: 'user',
                        content: rawText,
                    },
                ]
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            console.error("[OpenAI API 오류] :", response.status, errText);
            return null;
        }

        const data = await response.json();
        const opanaiResult = data.choices?.[0]?.message?.content?.trim();
        console.log("[1차] 파싱결과 : ", opanaiResult);

        if (!opanaiResult || opanaiResult === 'NO_ADDRESS') {
            return null;
        }

        // JSON 문자열 객체로 변환 (문자열 배열이 섞여 와도 안전하게 정규화)
        const parsed = JSON.parse(opanaiResult);
        const rawPlaces: unknown[] = Array.isArray(parsed.places) ? parsed.places : [];
        const places: ParsedPlaceItem[] = rawPlaces
            .map((entry): ParsedPlaceItem | null => {
                if (typeof entry === 'string' && entry.trim()) {
                    return { name: entry.trim() };
                }
                if (entry && typeof entry === 'object' && 'name' in entry) {
                    const obj = entry as { name?: unknown; recommend?: unknown };
                    if (typeof obj.name === 'string' && obj.name.trim()) {
                        return {
                            name: obj.name.trim(),
                            recommend: typeof obj.recommend === 'string' ? obj.recommend.trim() : undefined,
                        };
                    }
                }
                return null;
            })
            .filter((entry): entry is ParsedPlaceItem => entry !== null);

        if (places.length === 0) {
            return null;
        }

        // 2단계 ::: 카카오 키워드 검색으로 좌표 및 공식 주소 획득
        const results = await Promise.all(
            places.map(async (item, index) => {
                const kakaoResult = await searchKakaoKeyword(item.name);
                console.log(`[2차] '${item.name}' 파싱결과 :\n`, kakaoResult);

                if (!kakaoResult) {
                    console.warn("[2단계 결과없음] :\n", item.name);
                    return null; // ✅ 빈 배열([])이 아닌 null을 반환해야 아래 filter에서 걸러집니다.
                }

                // 허용 목록 내 코드만 채택하고, 아니면 recommend.tsx의 카테고리 매핑으로 대체
                const aiRecommend =
                    item.recommend && ALLOWED_RECOMMEND_CODES.has(item.recommend)
                        ? item.recommend
                        : undefined;

                // 목적지 기반 주변 추천 경유지 추출
                const nearbyList = await fetchNearbyRecommendations(kakaoResult, aiRecommend);

                return {
                    id: `${kakaoResult.id || Date.now()}_${index}`,
                    kakaoId: kakaoResult.id,
                    title: kakaoResult.place_name,
                    roadAddress: kakaoResult.road_address_name || kakaoResult.address_name,
                    addressName: kakaoResult.address_name,
                    placeName: kakaoResult.place_name,
                    lon: kakaoResult.x,
                    lat: kakaoResult.y,
                    phone: kakaoResult.phone,
                    placeUrl: kakaoResult.place_url,
                    categoryGroupCode: kakaoResult.category_group_code,
                    categoryGroupName: kakaoResult.category_group_name,
                    categoryName: kakaoResult.category_name,
                    distance: '계산중...',
                    nearbyList,
                    searchKeyword: item.name, // AI가 정제한 원래 검색어 (장소 수정 시 재검색용)
                };
            })
        );

        const validResults = results.filter((item): item is FinalDestination => item !== null);
        return validResults.length > 0 ? validResults : null;
    } catch (error) {
        console.error('파싱 오류: ', error);
        return null;
    }
}