import { Router } from 'express';
import {placeController} from "../controllers/place.controller";

const router = Router();

router.post('/', placeController.insert);
router.patch('/:id', placeController.update);
router.delete('/:id', placeController.delete);

export default router;
