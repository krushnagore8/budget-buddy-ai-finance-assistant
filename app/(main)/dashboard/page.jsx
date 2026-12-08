import Link from "next/link";
import { getUserAccounts, getDashboardData } from "@/actions/dashboard";
import { getCurrentBudget } from "@/actions/budget";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, ArrowRight } from "lucide-react";
import { CreateAccountDrawer } from "@/components/create-account-drawer";
import { AccountCard } from "./_components/account-card";
import { BudgetProgress } from "./_components/budget-progress";
import { DashboardOverview } from "./_components/transaction-overview";
import { StatCards } from "./_components/stat-cards";
import { PageHeader } from "../_components/page-header";

export default async function DashboardPage() {
  const [accounts, transactions] = await Promise.all([
    getUserAccounts(),
    getDashboardData(),
  ]);

  const safeAccounts = accounts || [];
  const safeTx = transactions || [];
  const defaultAccount =
    safeAccounts.find((a) => a.isDefault) || safeAccounts[0];

  let budgetData = null;
  if (defaultAccount) {
    budgetData = await getCurrentBudget(defaultAccount.id);
  }

  const totalBalance = safeAccounts.reduce(
    (sum, a) => sum + parseFloat(a.balance),
    0
  );

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  const currentMonthTx = safeTx.filter((t) => {
    const d = new Date(t.date);
    const inMonth = d >= startOfMonth && d <= endOfMonth;
    const inAccount = defaultAccount ? t.accountId === defaultAccount.id : true;
    return inMonth && inAccount;
  });

  const monthlyIncome = currentMonthTx
    .filter((t) => t.type === "INCOME")
    .reduce((s, t) => s + t.amount, 0);

  const monthlyExpenses =
    budgetData?.currentExpenses ??
    currentMonthTx
      .filter((t) => t.type === "EXPENSE")
      .reduce((s, t) => s + t.amount, 0);

  const isEmpty = safeAccounts.length === 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Welcome back. Here's an overview of your finances."
      />

      {isEmpty ? (
        <Card className="bg-white">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 rounded-full bg-blue-50 p-4">
              <Plus className="h-8 w-8 text-blue-600" />
            </div>
            <p className="text-lg font-semibold text-gray-900">
              Let's set up your first account
            </p>
            <p className="mt-1 max-w-md text-sm text-gray-600">
              You'll be able to track transactions, set budgets, and see AI
              insights about your spending.
            </p>
            <div className="mt-6">
              <CreateAccountDrawer>
                <Button className="gap-2 bg-blue-600 hover:bg-blue-700">
                  <Plus className="h-4 w-4" />
                  Create Account
                </Button>
              </CreateAccountDrawer>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <StatCards
            totalBalance={totalBalance}
            monthlyIncome={monthlyIncome}
            monthlyExpenses={monthlyExpenses}
            totalTransactions={safeTx.length}
          />

          <BudgetProgress
            initialBudget={budgetData?.budget}
            currentExpenses={budgetData?.currentExpenses || 0}
            accountName={defaultAccount?.name}
          />

          <DashboardOverview accounts={safeAccounts} transactions={safeTx} />

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Your accounts
                </h2>
                <p className="text-sm text-gray-500">
                  {safeAccounts.length} account
                  {safeAccounts.length !== 1 ? "s" : ""}
                </p>
              </div>
              <Link href="/accounts">
                <Button variant="ghost" className="gap-1 text-blue-600">
                  Manage
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {safeAccounts.slice(0, 5).map((account) => (
                <AccountCard key={account.id} account={account} />
              ))}
              <CreateAccountDrawer>
                <Card className="flex cursor-pointer items-center justify-center border-2 border-dashed border-gray-300 bg-white transition-colors hover:border-blue-400">
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="mb-3 rounded-full bg-blue-50 p-3">
                      <Plus className="h-6 w-6 text-blue-600" />
                    </div>
                    <p className="text-sm font-semibold text-gray-700">
                      Add Account
                    </p>
                  </CardContent>
                </Card>
              </CreateAccountDrawer>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
