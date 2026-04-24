import type { RequestHandler } from "express";
import { getAuth } from "@clerk/express";
import { eq, isNull, sql } from "drizzle-orm";
import { db, mealsTable } from "@workspace/db";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

const claimedUsers = new Set<string>();

export const requireAuth: RequestHandler = async (req, res, next) => {
  const auth = getAuth(req);
  const userId = (auth?.sessionClaims as { userId?: string } | undefined)?.userId || auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.userId = userId;

  // First time we see a user, claim any unowned (legacy/seeded) meals so
  // the first signed-in account inherits the demo set rather than landing
  // on an empty page. Only runs once per process per user.
  if (!claimedUsers.has(userId)) {
    claimedUsers.add(userId);
    try {
      await db.update(mealsTable).set({ userId }).where(isNull(mealsTable.userId));
    } catch (err) {
      req.log?.warn({ err }, "Failed to claim unowned meals");
    }
    void sql; // silence unused if any
  }

  next();
};
