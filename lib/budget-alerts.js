import { db } from "@/lib/prisma";
import { sendEmail } from "@/actions/send-email";
import EmailTemplate from "@/emails/template";

const DEFAULT_THRESHOLDS = [80, 100];

export function parseThresholds(raw) {
  try {
    const parsed = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return DEFAULT_THRESHOLDS;
    const clean = parsed
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n) && n > 0 && n <= 500);
    return Array.from(new Set(clean)).sort((a, b) => a - b);
  } catch {
    return DEFAULT_THRESHOLDS;
  }
}

export function parseTriggered(raw) {
  try {
    const parsed = JSON.parse(raw || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Given a budget and its current spend, fires an email for every threshold
 * that has been crossed this month but has not already been emailed.
 * Updates budget.triggered so each threshold only fires once per month.
 *
 * @param {Object} params
 * @param {Object} params.budget  — Budget row from Prisma (with parsed fields if needed)
 * @param {Object} params.user    — { email, name }
 * @param {string} params.accountName
 * @param {number} params.totalExpenses
 * @returns {Promise<{ fired: number[] }>}
 */
export async function fireThresholdAlerts({
  budget,
  user,
  accountName,
  totalExpenses,
}) {
  const budgetAmount = Number(
    budget.amount?.toNumber ? budget.amount.toNumber() : budget.amount
  );
  if (!budgetAmount || budgetAmount <= 0) return { fired: [] };

  const percentage = (totalExpenses / budgetAmount) * 100;
  const thresholds = parseThresholds(budget.thresholds);
  const triggered = parseTriggered(budget.triggered);
  const mk = monthKey();
  const firedThisMonth = new Set(
    Array.isArray(triggered[mk]) ? triggered[mk] : []
  );

  const crossings = thresholds
    .filter((t) => percentage >= t && !firedThisMonth.has(t))
    .sort((a, b) => a - b);

  if (crossings.length === 0) return { fired: [] };

  const sent = [];
  for (const threshold of crossings) {
    const result = await sendEmail({
      to: user.email,
      subject: `${threshold}% budget alert for ${accountName}`,
      react: EmailTemplate({
        userName: user.name,
        type: "budget-alert",
        data: {
          threshold,
          percentageUsed: percentage,
          budgetAmount: budgetAmount.toFixed(2),
          totalExpenses: Number(totalExpenses).toFixed(2),
          accountName,
        },
      }),
    });
    if (result.success) {
      sent.push(threshold);
      firedThisMonth.add(threshold);
    } else {
      console.error(
        `[budget-alerts] failed to email ${threshold}% alert to ${user.email}:`,
        result.error?.message
      );
      break; // Don't mark as fired; retry next time.
    }
  }

  if (sent.length > 0) {
    const newTriggered = { ...triggered, [mk]: Array.from(firedThisMonth).sort((a, b) => a - b) };
    await db.budget.update({
      where: { id: budget.id },
      data: {
        triggered: JSON.stringify(newTriggered),
        lastAlertSent: new Date(),
      },
    });
  }

  return { fired: sent };
}
