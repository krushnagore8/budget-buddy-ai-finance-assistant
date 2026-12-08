import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Wallet, BarChart3 } from "lucide-react";

const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function Stat({ label, value, icon: Icon, accent }) {
  return (
    <Card className="bg-white">
      <CardContent className="flex items-center justify-between p-5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <p className="mt-1 truncate text-2xl font-semibold text-gray-900">
            {value}
          </p>
        </div>
        <div className={`rounded-lg p-3 ${accent}`}>
          <Icon className="h-5 w-5 text-white" />
        </div>
      </CardContent>
    </Card>
  );
}

export function StatCards({
  totalBalance,
  monthlyIncome,
  monthlyExpenses,
  totalTransactions,
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        label="Total Balance"
        value={fmt(totalBalance)}
        icon={Wallet}
        accent="bg-blue-600"
      />
      <Stat
        label="Income (this month)"
        value={fmt(monthlyIncome)}
        icon={TrendingUp}
        accent="bg-emerald-600"
      />
      <Stat
        label="Expenses (this month)"
        value={fmt(monthlyExpenses)}
        icon={TrendingDown}
        accent="bg-rose-600"
      />
      <Stat
        label="Transactions"
        value={String(totalTransactions)}
        icon={BarChart3}
        accent="bg-purple-600"
      />
    </div>
  );
}
