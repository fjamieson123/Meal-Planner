import { Router, type IRouter } from "express";
import healthRouter from "./health";
import mealsRouter from "./meals";
import planRouter from "./plan";
import shoppingRouter from "./shopping";
import recipeRouter from "./recipe";

const router: IRouter = Router();

router.use(healthRouter);
router.use(mealsRouter);
router.use(planRouter);
router.use(shoppingRouter);
router.use(recipeRouter);

export default router;
