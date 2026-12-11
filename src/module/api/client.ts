const SERVER_URL= process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:4000';
const BASE_URL = `${SERVER_URL}/api/v1`;

const TIMEOUT_MS = 10_000;

export class ApiError extends Error
{
    constructor(public status: number, message: string) {
        super(message);
    }
}

type RequestOptions= {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;      // 서버에 보낼 객체 (JSON 으로 바꿔서 보내요)
    retry?: number;      // 네트워크 실패 시 다시 시도할 횟수
}

// 서버 응답 공통 모양
type ApiResponse<T> =
    | { ok: true; data: T }
    | { ok: false; message: string };

export async function apiRequest<T>(path: string, options: RequestOptions={}):Promise<T>
{
    const {method = 'GET', body, retry = 0} = options;
    const controller = new AbortController();
    const timer = setTimeout(()=> controller.abort(), TIMEOUT_MS);

    // 1. 요청
    let response : Response;
    try {
        response = await fetch(`${BASE_URL}${path}`,{
            method,
            headers:body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
            body: body !== undefined ? JSON.stringify(body): undefined,
            signal: controller.signal,
        });
    }catch {
        // 서버에 닿지 못함 → 남은 횟수가 있으면 한 번 더
        if (retry > 0)
            return apiRequest<T>(path, { ...options, retry: retry - 1 });

        throw new ApiError(0, '서버에 연결할 수 없어요');
    } finally {
        clearTimeout(timer);   // 성공이든 실패든 타이머 정리
    }
    
    // 2. 응답 JSON 일기
    let json: ApiResponse<T>;
    try {
        json = await response.json();
    }catch {
        // JSON 이 아닌 응답 (예: 주소를 잘못 써서 Express 기본 404 HTML 이 온 경우)
        throw new ApiError(response.status, '서버 응답을 읽을 수 없어요');
    }
    
    // 3. 성공 / 실패 여부

    if(!json.ok)
        // 서버가 보낸 메시지 그대로 ("이미 추가된 장소예요" 등)
        throw new ApiError(response.status, json.message);

    return json.data;
}