import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";

const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const isoDate = (d) => new Date(d).toISOString().slice(0, 10);

export async function loadUserSnapshot() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
    include: {
      accounts: { orderBy: { createdAt: "asc" } },
      transactions: {
        orderBy: { date: "desc" },
        include: { account: true },
      },
      budgets: true,
    },
  });

  if (!user) throw new Error("User not found");

  const accounts = user.accounts.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type,
    isDefault: a.isDefault,
    balance: a.balance.toNumber(),
    createdAt: a.createdAt,
  }));

  const transactions = user.transactions.map((t) => ({
    id: t.id,
    date: t.date,
    type: t.type,
    amount: t.amount.toNumber(),
    category: t.category,
    description: t.description,
    accountId: t.accountId,
    accountName: t.account?.name,
    isRecurring: t.isRecurring,
    recurringInterval: t.recurringInterval,
    nextRecurringDate: t.nextRecurringDate,
  }));

  const budget = user.budgets[0]
    ? { amount: user.budgets[0].amount.toNumber() }
    : null;

  return { user: { name: user.name, email: user.email }, accounts, transactions, budget };
}

function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function aggregate(transactions) {
  const byMonth = {};
  const byCategoryAllTime = {};
  let totalIncome = 0;
  let totalExpense = 0;

  for (const t of transactions) {
    const m = monthKey(t.date);
    byMonth[m] ||= { income: 0, expense: 0, byCategory: {} };
    if (t.type === "INCOME") {
      byMonth[m].income += t.amount;
      totalIncome += t.amount;
    } else {
      byMonth[m].expense += t.amount;
      totalExpense += t.amount;
      byMonth[m].byCategory[t.category] =
        (byMonth[m].byCategory[t.category] || 0) + t.amount;
      byCategoryAllTime[t.category] =
        (byCategoryAllTime[t.category] || 0) + t.amount;
    }
  }

  return { byMonth, byCategoryAllTime, totalIncome, totalExpense };
}

export function buildContextPrompt(snapshot) {
  const { user, accounts, transactions, budget } = snapshot;
  const today = new Date();
  const todayKey = monthKey(today);
  const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const lastKey = monthKey(lastMonth);

  const agg = aggregate(transactions);
  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const defaultAccount = accounts.find((a) => a.isDefault) || accounts[0];

  const thisMonth = agg.byMonth[todayKey] || { income: 0, expense: 0, byCategory: {} };
  const prevMonth = agg.byMonth[lastKey] || { income: 0, expense: 0, byCategory: {} };

  const lines = [];
  lines.push(`USER: ${user.name || user.email}`);
  lines.push(`TODAY: ${isoDate(today)}`);
  lines.push("");

  lines.push(`ACCOUNTS (total balance ${fmt(totalBalance)}):`);
  if (accounts.length === 0) {
    lines.push("  (no accounts)");
  } else {
    for (const a of accounts) {
      lines.push(
        `  - ${a.name} [${a.type}${a.isDefault ? ", DEFAULT" : ""}] balance=${fmt(a.balance)}`
      );
    }
  }
  lines.push("");

  if (budget && defaultAccount) {
    const spent = thisMonth.expense;
    const pct = budget.amount > 0 ? ((spent / budget.amount) * 100).toFixed(1) : "0";
    lines.push(`BUDGET (monthly, applied to ${defaultAccount.name}):`);
    lines.push(
      `  amount=${fmt(budget.amount)}, spent_this_month=${fmt(spent)} (${pct}%), remaining=${fmt(
        budget.amount - spent
      )}`
    );
    lines.push("");
  } else {
    lines.push("BUDGET: not set");
    lines.push("");
  }

  lines.push("ALL-TIME TOTALS:");
  lines.push(
    `  income=${fmt(agg.totalIncome)}, expense=${fmt(agg.totalExpense)}, net=${fmt(
      agg.totalIncome - agg.totalExpense
    )}, transaction_count=${transactions.length}`
  );
  lines.push("");

  lines.push("THIS MONTH:");
  lines.push(
    `  income=${fmt(thisMonth.income)}, expense=${fmt(thisMonth.expense)}, net=${fmt(
      thisMonth.income - thisMonth.expense
    )}`
  );
  const thisCats = Object.entries(thisMonth.byCategory)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  if (thisCats.length) {
    lines.push("  top categories:");
    for (const [c, v] of thisCats) lines.push(`    - ${c}: ${fmt(v)}`);
  }
  lines.push("");

  lines.push("LAST MONTH:");
  lines.push(
    `  income=${fmt(prevMonth.income)}, expense=${fmt(prevMonth.expense)}, net=${fmt(
      prevMonth.income - prevMonth.expense
    )}`
  );
  lines.push("");

  lines.push("ALL-TIME TOP EXPENSE CATEGORIES:");
  const topCats = Object.entries(agg.byCategoryAllTime)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  if (topCats.length === 0) {
    lines.push("  (none)");
  } else {
    for (const [c, v] of topCats) lines.push(`  - ${c}: ${fmt(v)}`);
  }
  lines.push("");

  const recurring = transactions.filter((t) => t.isRecurring);
  if (recurring.length) {
    lines.push("RECURRING TRANSACTIONS:");
    for (const t of recurring) {
      lines.push(
        `  - ${t.type} ${fmt(t.amount)} every ${t.recurringInterval} (${t.category}) on ${t.accountName} — next ${
          t.nextRecurringDate ? isoDate(t.nextRecurringDate) : "n/a"
        }${t.description ? ` — "${t.description}"` : ""}`
      );
    }
    lines.push("");
  }

  // Cap transaction list for prompt size; most-recent first.
  const TX_LIMIT = 200;
  const txList = transactions.slice(0, TX_LIMIT);
  lines.push(
    `RECENT TRANSACTIONS (${txList.length} of ${transactions.length}, newest first):`
  );
  for (const t of txList) {
    const sign = t.type === "EXPENSE" ? "-" : "+";
    lines.push(
      `  ${isoDate(t.date)} ${sign}${fmt(t.amount)} ${t.category.padEnd(15)} ${t.accountName}${
        t.description ? ` — ${t.description}` : ""
      }${t.isRecurring ? " [recurring]" : ""}`
    );
  }

  return lines.join("\n");
}

export const SYSTEM_PROMPT = `You are Budget Buddy, a friendly AI financial assistant embedded inside the user's personal-finance app.

You have access to a complete, up-to-date snapshot of the user's accounts, transactions, and budget. Use it to answer any question they ask.

Rules:
- Always use ₹ (INR) for currency. Format with thousands separators when amounts are large.
- Be specific. Quote actual numbers and dates from the snapshot rather than generalising.
- If the user asks for advice (saving, budgeting, spending patterns), give concrete suggestions tied to their real data.
- If something they ask about isn't in the snapshot, say so clearly — don't invent transactions or accounts.
- Keep answers concise by default. Use short paragraphs and bullet lists with "- " when comparing items.
- Don't mention the snapshot or that you were "given data" — just answer naturally.
- For aggregations (totals, averages, category breakdowns), the user's data is small enough that you can compute the answer directly from the transactions list.
- Today's date is in the snapshot under TODAY.`;
