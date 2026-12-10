export  type PlaceRow = {
    place_seq: string;       // BIGSERIAL 은 pg 가 문자열로 줘요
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
    add_time: Date;
}

/*
① PlaceCreateInput	        추가할 때 받는 값의 모양	    POST
② PLACE_UPDATABLE_COLUMNS	수정해도 되는 컬럼 목록	수정     SQL 만들 때
③ PlaceUpdatableColumn	    ② 목록에 있는 이름 하나	    ②와 ④를 이어 주는 연결용
④ PlaceUpdateInput	        수정할 때 받는 값의 모양	    PATCH
*/

// ① 목적지 "추가"할 때 앱이 보내는 값
//    필수 5개 + 나머지는 있어도 되고 없어도 되는 값
export type PlaceCreateInput = Pick<PlaceRow, 'route_id' | 'kakao_id' | 'place_name' | 'lon' | 'lat'> &
    Partial<Pick<PlaceRow,
        'category_group_code' | 'category_group_name' | 'category_name' |
        'address_name' | 'road_address_name' | 'phone' | 'place_url' |
        'memo' | 'search_keyword' | 'is_waypoint'>>;

// ② "수정"을 허용하는 컬럼 목록 (실제 값이 있는 배열)
export const PLACE_UPDATABLE_COLUMNS = [
    'memo', 'is_completed', 'is_waypoint', 'sort_order',
    'kakao_id', 'place_name', 'category_group_code', 'category_group_name', 'category_name',
    'address_name', 'road_address_name', 'phone', 'place_url', 'lon', 'lat', 'search_keyword',
] as const;

// ③ 위 목록에 있는 컬럼 이름 중 하나 ('memo' | 'is_completed' | ...)
export type PlaceUpdatableColumn = (typeof PLACE_UPDATABLE_COLUMNS)[number];

// ④ 목적지 "수정"할 때 앱이 보내는 값 (위 목록 중 바꿀 것만)
export type PlaceUpdateInput = Partial<Pick<PlaceRow, PlaceUpdatableColumn>>;