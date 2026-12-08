import { searchKakaoKeyword } from "@/module/address/kakaoapi";

const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY;

export interface FinalDestination {
    id: string;
    title: string;
    roadAddress: string;
    placeName: string;
    lat: string;
    lon: string;
    distance: string;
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
                        content: `너는 한국어 비정형 문장(카톡/문자)에서 장소 및 주소 키워드를 정제하는 엔진이다.
                        [필수 정제 규칙]
                        [수정 및 추출 규칙]
1. 지역명+상호명 조합에서 오타가 의심되면 발음이나 글자가 비슷한 유명 상호로 적극 추측하여 교정한다.
2. 약칭이나 브랜드 줄임말("이비가" -> "이비가짬뽕", "스벅" -> "스타벅스")은 지도 검색에 유리한 유명 정식 상호로 보정한다.
3. 인사말, 시간, 공동현관 비밀번호, 오라는 명령어("와라", "오세요" 등), 단순 위치 상태 문구("나 여기 있어", "지금 도착함" 등), 방문/약속 제안 문구("올래??", "갈래?", "보자" 등)는 완전히 삭제하고 장소/주소 명칭만 남긴다.
4. 특수문자나 쉼표는 지우고, 하나의 장소 내부 정보(예: 지역명+상호명)만 띄어쓰기로 연결한다.
5. 문장에 여러 장소가 나열된 경우 하나로 합치지 말고 방문 순서대로 각각 분리하여 JSON 배열("places")에 담는다. (단일 장소여도 배열에 1개 요소로 담는다.)
6. 장소나 주소에 관한 정보(지역/동/역/가게명 등)가 아예 없는 일반 대화일 때만 빈 배열 {"places": []} 로 응답한다.
                        
                        [입출력 예시 - 반드시 아래 JSON 양식을 따른다]
- 입력: "이비가 시청점으로와ㅓ"
                          출력: {"places": ["이비가짬뽕 시청점"]}
- 입력: "강남역 2번출구 스벅 오세여"
                          출력: {"places": ["강남역 2번출구 스타벅스"]}
- 입력: "내일 홍대 투썸 ㄱㄱ"
                          출력: {"places": ["홍대입구역 투썸플레이스"]}
- 입력: "오늘 전민동 광세족발(공동현관 #1234) 갔다가 충남대병원 들러서 유성온천역 스벅 가자!"
                          출력: {"places": ["전민동 광세족발", "충남대병원", "유성온천역 스타벅스"]}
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

        // JSON 문자열 객체로 변환
        const parsed = JSON.parse(opanaiResult);
        const place: string[] = Array.isArray(parsed.places) ? parsed.places : [];

        if (place.length === 0) {
            return null;
        }

        // 2단계 ::: 카카오 키워드 검색으로 좌표 및 공식 주소 획득
        const results = await Promise.all(
            place.map(async (placeKeyword, index) => {
                const kakaoResult = await searchKakaoKeyword(placeKeyword);
                console.log(`[2차] '${placeKeyword}' 파싱결과 :\n`, kakaoResult);

                if (!kakaoResult) {
                    console.warn("[2단계 결과없음] :\n", placeKeyword);
                    return null; // ✅ 빈 배열([])이 아닌 null을 반환해야 아래 filter에서 걸러집니다.
                }

                return {
                    id: `${kakaoResult.id || Date.now()}_${index}`,
                    title: kakaoResult.place_name,
                    roadAddress: kakaoResult.road_address_name || kakaoResult.address_name,
                    placeName: kakaoResult.place_name,
                    lon: kakaoResult.x, // 경도 (내비 목적지 x)
                    lat: kakaoResult.y, // 위도 (내비 목적지 y)
                    distance: '계산중...'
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