// [직접 타이핑] routes 테이블 한 줄의 모양 (컬럼과 같게)
export type RouteStatus = 'setup' | 'driving' | 'done';

export type RouteRow = {
    route_id: string;
    user_id: string;
    route_date: string;
    route_status: RouteStatus;
    add_time: Date;
}

