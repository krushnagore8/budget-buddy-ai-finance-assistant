"use client";

import { useState } from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { format } from "date-fns";
import {
  ArrowUpRight,
  ArrowDownRight,
  Receipt,
  PieChart as PieChartIcon,
  Clock,
} from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { categoryColors } from "@/data/categories";

const FALLBACK_COLORS = [
  "#2563eb", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6",
  "#06b6d4", "#84cc16", "#f97316", "#ec4899", "#6366f1",
];

const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function DashboardOverview({ accounts, transactions }) {
  const [selectedAccountId, setSelectedAccountId] = useState(
    accounts.find((a) => a.isDefault)?.id || accounts[0]?.id
  );

  const accountTx = transactions.filter(
    (t) => t.accountId === selectedAccountId
  );

  const recent = [...accountTx]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  const now = new Date();
  const monthExpenses = accountTx.filter((t) => {
    const d = new Date(t.date);
    return (
      t.type === "EXPENSE" &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  });

  const byCategory = monthExpenses.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + t.amount;
    return acc;
  }, {});

  const pieData = Object.entries(byCategory).map(([name, value]) => ({
    name,
    value,
  }));

  const totalExpenses = monthExpenses.reduce((s, t) => s + t.amount, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="bg-white">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-emerald-600 p-2">
              <Clock className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold text-gray-900">
                Recent Transactions
              </CardTitle>
              <p className="text-xs text-gray-500">Latest activity</p>
            </div>
          </div>
          <Select
            value={selectedAccountId}
            onValueChange={setSelectedAccountId}
          >
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Select account" />
            </SelectTrigger>
            <SelectContent>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="space-y-2">
          {recent.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-200 px-6 py-10 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                <Receipt className="h-6 w-6 text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-700">
                No recent transactions
              </p>
            </div>
          ) : (
            recent.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2.5 transition-colors hover:bg-slate-50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`rounded-lg p-2 ${
                      t.type === "EXPENSE" ? "bg-rose-50" : "bg-emerald-50"
                    }`}
                  >
                    {t.type === "EXPENSE" ? (
                      <ArrowDownRight className="h-4 w-4 text-rose-600" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4 text-emerald-600" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {t.description || "Untitled transaction"}
                    </p>
                    <p className="text-xs text-gray-500">
                      {format(new Date(t.date), "MMM dd, yyyy")} ·{" "}
                      <span className="capitalize">{t.category}</span>
                    </p>
                  </div>
                </div>
                <p
                  className={`text-sm font-semibold ${
                    t.type === "EXPENSE" ? "text-rose-600" : "text-emerald-600"
                  }`}
                >
                  {t.type === "EXPENSE" ? "-" : "+"}
                  {fmt(t.amount)}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="bg-white">
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 pb-3">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-purple-600 p-2">
              <PieChartIcon className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold text-gray-900">
                This Month by Category
              </CardTitle>
              <p className="text-xs text-gray-500">
                Total {fmt(totalExpenses)}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pb-4">
          {pieData.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-200 px-6 py-10 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                <PieChartIcon className="h-6 w-6 text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-700">
                No expenses this month
              </p>
            </div>
          ) : (
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {pieData.map((entry, i) => (
                      <Cell
                        key={entry.name}
                        fill={
                          categoryColors[entry.name] ||
                          FALLBACK_COLORS[i % FALLBACK_COLORS.length]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [fmt(value), name]}
                    contentStyle={{
                      backgroundColor: "white",
                      border: "1px solid #e5e7eb",
                      borderRadius: 8,
                      fontSize: 12,
                      textTransform: "capitalize",
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 12, textTransform: "capitalize" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
