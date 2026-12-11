// 서버(API)가 주고받는 데이터 모양
// server/src/types 와 같은 모양이에요. 서버 쪽을 바꾸면 여기도 같이 바꿔요. (server/API_DOC.md 참고)

export type RouteStatus = 'setup' | 'driving' | 'done';

// routes 테이블 한 줄
export type RouteRow = {
    route_id: string;
    user_id: string;
    route_date: string;      // 'YYYY-MM-DD'
    route_status: RouteStatus;
    add_time: string;        // JSON 으로 오면 날짜는 문자열이에요
};

// places 테이블 한 줄
export type PlaceRow = {
    place_seq: string;
    route_id: string;
    kakao_id: string;
    user_id: string;
    place_name: string;
    category_group_code: string | null;
    category_group_name: string | null;
    category_name: string | null;
    address_name: string | null;
    road_address_name: string | null;
    phone: string | null;
    place_url: string | null;
    lon: number;
    lat: number;
    memo: string | null;
    search_keyword: string | null;
    is_waypoint: boolean;
    is_completed: boolean;
    bookmark_status: boolean;
    sort_order: number | null;
    add_time: string;
};

// GET /routes/today 응답
export type TodayRoute = {
    route: RouteRow | null;
    places: PlaceRow[];
};

// POST /places 요청 본문
export type PlaceCreateInput = {
    route_id: string;
    kakao_id: string;
    place_name: string;
    lon: number;
    lat: number;
    category_group_code?: string | null;
    category_group_name?: string | null;
    category_name?: string | null;
    address_name?: string | null;
    road_address_name?: string | null;
    phone?: string | null;
    place_url?: string | null;
    memo?: string | null;
    search_keyword?: string | null;
    is_waypoint?: boolean;
};

// PATCH /places/:id 요청 본문 (바꿀 것만)
export type PlaceUpdateInput = Partial<Omit<PlaceCreateInput, 'route_id'> & {
    is_completed: boolean;
    sort_order: number;
}>;
