import { Router, type IRouter } from "express";
import healthRouter from "./health";
import mealsRouter from "./meals";
import planRouter from "./plan";
import shoppingRouter from "./shopping";
import recipeRouter from "./recipe";
import settingsRouter from "./settings";
import sharesRouter from "./shares";

const router: IRouter = Router();

router.use(healthRouter);
router.use(mealsRouter);
router.use(planRouter);
router.use(shoppingRouter);
router.use(recipeRouter);
router.use(settingsRouter);
router.use(sharesRouter);

export default router;
