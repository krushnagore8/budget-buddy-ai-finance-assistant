"use server";

import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { z } from "zod";
import aj from "@/lib/arcjet";
import { request } from "@arcjet/next";
import { fireThresholdAlerts } from "@/lib/budget-alerts";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const RECEIPT_CATEGORIES = [
  "housing", "transportation", "groceries", "utilities",
  "entertainment", "food", "shopping", "healthcare",
  "education", "personal", "travel", "insurance",
  "gifts", "bills", "other-expense",
];

const receiptResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    amount: { type: SchemaType.NUMBER },
    date: { type: SchemaType.STRING, description: "ISO 8601 date" },
    description: { type: SchemaType.STRING },
    merchantName: { type: SchemaType.STRING },
    category: { type: SchemaType.STRING, enum: RECEIPT_CATEGORIES, format: "enum" },
  },
  required: ["amount", "date", "description", "merchantName", "category"],
};

const receiptZodSchema = z.object({
  amount: z.number().nonnegative(),
  date: z.string().min(1),
  description: z.string(),
  merchantName: z.string(),
  category: z.enum(RECEIPT_CATEGORIES),
});

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

const serializeAmount = (obj) => ({
  ...obj,
  amount: obj.amount.toNumber(),
});

// Create Transaction
export async function createTransaction(data) {
  try {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    // Get request data for ArcJet
    const req = await request();

    // Check rate limit
    const decision = await aj.protect(req, {
      userId,
      requested: 1, // Specify how many tokens to consume
    });

    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        const { remaining, reset } = decision.reason;
        console.error({
          code: "RATE_LIMIT_EXCEEDED",
          details: {
            remaining,
            resetInSeconds: reset,
          },
        });

        throw new Error("Too many requests. Please try again later.");
      }

      throw new Error("Request blocked");
    }

    const user = await db.user.findUnique({
      where: { clerkUserId: userId },
    });

    if (!user) {
      throw new Error("User not found");
    }

    const account = await db.account.findUnique({
      where: {
        id: data.accountId,
        userId: user.id,
      },
    });

    if (!account) {
      throw new Error("Account not found");
    }

    // Calculate new balance
    const balanceChange = data.type === "EXPENSE" ? -data.amount : data.amount;
    const newBalance = account.balance.toNumber() + balanceChange;

    // Create transaction and update account balance
    const transaction = await db.$transaction(async (tx) => {
      const newTransaction = await tx.transaction.create({
        data: {
          ...data,
          userId: user.id,
          nextRecurringDate:
            data.isRecurring && data.recurringInterval
              ? calculateNextRecurringDate(data.date, data.recurringInterval)
              : null,
        },
      });

      await tx.account.update({
        where: { id: data.accountId },
        data: { balance: newBalance },
      });

      return newTransaction;
    });

    revalidatePath("/dashboard");
    revalidatePath(`/account/${transaction.accountId}`);

    // Check budget status in real-time if it's an expense
    if (data.type === "EXPENSE") {
      await checkBudgetStatus(user.id, data.accountId);
    }

    return { success: true, data: serializeAmount(transaction) };
  } catch (error) {
    throw new Error(error.message);
  }
}

export async function getTransaction(id) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  if (!user) throw new Error("User not found");

  const transaction = await db.transaction.findUnique({
    where: {
      id,
      userId: user.id,
    },
  });

  if (!transaction) throw new Error("Transaction not found");

  return serializeAmount(transaction);
}

const updateTransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.number().finite().positive(),
  description: z.string().optional(),
  date: z.date(),
  accountId: z.string().min(1),
  category: z.string().min(1),
  isRecurring: z.boolean(),
  recurringInterval: z.enum(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]).optional(),
});

export async function updateTransaction(id, data) {
  try {
    const validation = updateTransactionSchema.safeParse(data);
    if (!validation.success) {
      throw new Error("Invalid transaction data");
    }
    const input = validation.data;

    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
      where: { clerkUserId: userId },
    });
    if (!user) throw new Error("User not found");

    const originalTransaction = await db.transaction.findFirst({
      where: { id, userId: user.id },
    });
    if (!originalTransaction) throw new Error("Transaction not found");

    const targetAccount = await db.account.findFirst({
      where: { id: input.accountId, userId: user.id },
      select: { id: true },
    });
    if (!targetAccount) throw new Error("Account not found");

    const oldBalanceChange =
      originalTransaction.type === "EXPENSE"
        ? -originalTransaction.amount.toNumber()
        : originalTransaction.amount.toNumber();
    const newBalanceChange =
      input.type === "EXPENSE" ? -input.amount : input.amount;

    const transaction = await db.$transaction(async (tx) => {
      const updated = await tx.transaction.update({
        where: { id, userId: user.id },
        data: {
          type: input.type,
          amount: input.amount,
          description: input.description,
          date: input.date,
          category: input.category,
          accountId: input.accountId,
          isRecurring: input.isRecurring,
          recurringInterval: input.isRecurring
            ? input.recurringInterval
            : null,
          nextRecurringDate:
            input.isRecurring && input.recurringInterval
              ? calculateNextRecurringDate(input.date, input.recurringInterval)
              : null,
        },
      });

      if (originalTransaction.accountId === input.accountId) {
        await tx.account.update({
          where: { id: input.accountId, userId: user.id },
          data: {
            balance: { increment: newBalanceChange - oldBalanceChange },
          },
        });
      } else {
        await tx.account.update({
          where: { id: originalTransaction.accountId, userId: user.id },
          data: { balance: { increment: -oldBalanceChange } },
        });
        await tx.account.update({
          where: { id: input.accountId, userId: user.id },
          data: { balance: { increment: newBalanceChange } },
        });
      }

      return updated;
    });

    revalidatePath("/dashboard");
    revalidatePath(`/account/${originalTransaction.accountId}`);
    revalidatePath(`/account/${transaction.accountId}`);

    if (
      originalTransaction.type === "EXPENSE" &&
      originalTransaction.accountId !== input.accountId
    ) {
      await checkBudgetStatus(user.id, originalTransaction.accountId);
    }
    if (input.type === "EXPENSE") {
      await checkBudgetStatus(user.id, input.accountId);
    }

    return { success: true, data: serializeAmount(transaction) };
  } catch (error) {
    throw new Error(error.message);
  }
}

// Get User Transactions
export async function getUserTransactions(query = {}) {
  try {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
      where: { clerkUserId: userId },
    });

    if (!user) {
      throw new Error("User not found");
    }

    const transactions = await db.transaction.findMany({
      where: {
        userId: user.id,
        ...query,
      },
      include: {
        account: true,
      },
      orderBy: {
        date: "desc",
      },
    });

    const serialized = transactions.map((t) => ({
      ...t,
      amount: t.amount.toNumber(),
      account: t.account
        ? { ...t.account, balance: t.account.balance.toNumber() }
        : undefined,
    }));

    return { success: true, data: serialized };
  } catch (error) {
    throw new Error(error.message);
  }
}

// Scan Receipt
export async function scanReceipt(file) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Receipt scanning is not configured");
  }
  if (!file?.type?.startsWith("image/")) {
    throw new Error("Please upload an image file");
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    throw new Error("Image must be under 5MB");
  }

  const arrayBuffer = await file.arrayBuffer();
  const base64String = Buffer.from(arrayBuffer).toString("base64");

  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: receiptResponseSchema,
      temperature: 0,
    },
  });

  const prompt =
    "Extract the receipt details from this image. " +
    "If the image is not a receipt, set amount to 0, " +
    "merchantName and description to empty strings, " +
    "category to 'other-expense', and date to today in ISO format.";

  let parsed;
  try {
    const result = await model.generateContent([
      { inlineData: { data: base64String, mimeType: file.type } },
      prompt,
    ]);
    parsed = JSON.parse(result.response.text());
  } catch (error) {
    console.error("scanReceipt: Gemini call failed:", error.message);
    throw new Error("Could not read this receipt. Try a clearer photo.");
  }

  const validated = receiptZodSchema.safeParse(parsed);
  if (!validated.success) {
    console.error("scanReceipt: invalid Gemini shape:", validated.error.issues);
    throw new Error("Could not read this receipt. Try a clearer photo.");
  }

  const date = new Date(validated.data.date);
  return {
    amount: validated.data.amount,
    date: isNaN(date.getTime()) ? new Date() : date,
    description: validated.data.description,
    category: validated.data.category,
    merchantName: validated.data.merchantName,
  };
}

// Helper function to check budget status in real-time after a transaction
async function checkBudgetStatus(userId, accountId) {
  try {
    const budget = await db.budget.findUnique({
      where: { userId },
      include: { user: { include: { accounts: true } } },
    });
    if (!budget) return;

    const startDate = new Date();
    startDate.setDate(1);

    const expenses = await db.transaction.aggregate({
      where: {
        userId,
        accountId,
        type: "EXPENSE",
        date: { gte: startDate },
      },
      _sum: { amount: true },
    });

    const totalExpenses = expenses._sum.amount?.toNumber() || 0;
    const account =
      budget.user.accounts.find((a) => a.id === accountId) ||
      budget.user.accounts.find((a) => a.isDefault) ||
      budget.user.accounts[0];
    if (!account) return;

    await fireThresholdAlerts({
      budget,
      user: budget.user,
      accountName: account.name,
      totalExpenses,
    });
  } catch (error) {
    console.error("[Budget Check] Error:", error?.message || error);
    // Never break the transaction write over a budget-alert problem.
  }
}

// Helper function to calculate next recurring date
function calculateNextRecurringDate(startDate, interval) {
  const date = new Date(startDate);

  switch (interval) {
    case "DAILY":
      date.setDate(date.getDate() + 1);
      break;
    case "WEEKLY":
      date.setDate(date.getDate() + 7);
      break;
    case "MONTHLY":
      date.setMonth(date.getMonth() + 1);
      break;
    case "YEARLY":
      date.setFullYear(date.getFullYear() + 1);
      break;
  }

  return date;
}
