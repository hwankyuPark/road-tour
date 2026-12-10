export const routeSql = {
    findToday: `
        SELECT 
            route_id, user_id,
            to_char(route_date, 'YYYY-MM-DD') AS route_date,
            route_status,
            add_time
        FROM routes
        WHERE user_id = $1
            AND route_status <> 'done'
            AND (route_date = (NOW() AT TIME ZONE 'Asia/Seoul')::date OR route_status = 'driving')
        ORDER BY add_time DESC
        LIMIT 1`,
    insert: `
        INSERT INTO routes (route_id, user_id)
        VALUES ($1, $2)
        RETURNING route_id, user_id, to_char(route_date, 'YYYY-MM-DD') AS route_date, route_status, add_time
    `,
    updateStatus:`
        UPDATE routes SET route_status = $1
        WHERE route_id = $2 AND user_id = $3
        RETURNING route_id, user_id, to_char(route_date, 'YYYY-MM-DD') AS route_date, route_status, add_time
    `
}