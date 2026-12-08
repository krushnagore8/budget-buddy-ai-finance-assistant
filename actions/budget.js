"use server";

import { db } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { parseThresholds, parseTriggered } from "@/lib/budget-alerts";

function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function getCurrentBudget(accountId) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) throw new Error("User not found");

  const budget = await db.budget.findFirst({ where: { userId: user.id } });

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  const expenses = await db.transaction.aggregate({
    where: {
      userId: user.id,
      type: "EXPENSE",
      date: { gte: startOfMonth, lte: endOfMonth },
      accountId,
    },
    _sum: { amount: true },
  });

  const firedThisMonth = budget
    ? parseTriggered(budget.triggered)[monthKey(now)] || []
    : [];

  return {
    budget: budget
      ? {
          ...budget,
          amount: budget.amount.toNumber(),
          thresholds: parseThresholds(budget.thresholds),
          firedThisMonth: [...firedThisMonth].sort((a, b) => a - b),
        }
      : null,
    currentExpenses: expenses._sum.amount ? expenses._sum.amount.toNumber() : 0,
  };
}

export async function updateBudget(amount) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) throw new Error("User not found");

  const budget = await db.budget.upsert({
    where: { userId: user.id },
    update: { amount },
    create: { userId: user.id, amount },
  });

  revalidatePath("/dashboard");
  revalidatePath("/budget");
  return {
    success: true,
    data: {
      ...budget,
      amount: budget.amount.toNumber(),
      thresholds: parseThresholds(budget.thresholds),
    },
  };
}

export async function setThresholds(thresholds) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({ where: { clerkUserId: userId } });
  if (!user) throw new Error("User not found");

  const clean = Array.from(
    new Set(
      (Array.isArray(thresholds) ? thresholds : [])
        .map((n) => Math.round(Number(n)))
        .filter((n) => Number.isFinite(n) && n > 0 && n <= 500)
    )
  ).sort((a, b) => a - b);

  if (clean.length === 0) {
    throw new Error("At least one threshold is required");
  }
  if (clean.length > 10) {
    throw new Error("Maximum of 10 thresholds allowed");
  }

  const budget = await db.budget.findFirst({ where: { userId: user.id } });
  if (!budget) throw new Error("Set a budget amount first");

  // Keep already-triggered thresholds only if they're still in the list.
  const triggered = parseTriggered(budget.triggered);
  const mk = monthKey();
  const stillRelevant = (triggered[mk] || []).filter((t) => clean.includes(t));
  const newTriggered = { ...triggered, [mk]: stillRelevant };

  const updated = await db.budget.update({
    where: { id: budget.id },
    data: {
      thresholds: JSON.stringify(clean),
      triggered: JSON.stringify(newTriggered),
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/budget");
  return {
    success: true,
    data: {
      ...updated,
      amount: updated.amount.toNumber(),
      thresholds: parseThresholds(updated.thresholds),
      firedThisMonth: stillRelevant,
    },
  };
}
