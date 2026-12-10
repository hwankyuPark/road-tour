// URL ↔ controller 연결만 해요. 로직은 넣지 않아요.
// 이 파일은 /api/v1/routes 아래 주소를 담당해요.
import { Router } from 'express';
import {routeController} from '../controllers/route.controller';

const router = Router();

router.get('/today', routeController.getToday);
router.post('/', routeController.create);
router.patch('/:id', routeController.changeStatus);

export default  router;