import Link from "next/link";
import { getUserAccounts } from "@/actions/dashboard";
import { getCurrentBudget } from "@/actions/budget";
import { BudgetProgress } from "../dashboard/_components/budget-progress";
import { PageHeader } from "../_components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Wallet } from "lucide-react";

export default async function BudgetPage() {
  const accounts = (await getUserAccounts()) || [];
  const defaultAccount = accounts.find((a) => a.isDefault) || accounts[0];

  let budgetData = null;
  if (defaultAccount) {
    budgetData = await getCurrentBudget(defaultAccount.id);
  }

  return (
    <div>
      <PageHeader
        title="Budget"
        description={
          defaultAccount
            ? `Monthly budget for ${defaultAccount.name}.`
            : "Set a monthly spending budget for your default account."
        }
      />

      {!defaultAccount ? (
        <Card className="bg-white">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 rounded-full bg-blue-50 p-4">
              <Wallet className="h-8 w-8 text-blue-600" />
            </div>
            <p className="text-lg font-semibold text-gray-900">
              You need an account first
            </p>
            <p className="mt-1 max-w-sm text-sm text-gray-600">
              Create a bank account so we know what to budget against.
            </p>
            <Link href="/accounts" className="mt-6">
              <Button className="bg-blue-600 hover:bg-blue-700">
                Go to Accounts
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <BudgetProgress
          initialBudget={budgetData?.budget}
          currentExpenses={budgetData?.currentExpenses || 0}
        />
      )}
    </div>
  );
}
