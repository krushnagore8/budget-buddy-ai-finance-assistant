import Link from "next/link";
import { getUserTransactions } from "@/actions/transaction";
import { getUserAccounts } from "@/actions/dashboard";
import { TransactionTable } from "../account/_components/transaction-table";
import { PageHeader } from "../_components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Receipt } from "lucide-react";

export default async function TransactionsPage() {
  const [{ data: transactions = [] }, accounts] = await Promise.all([
    getUserTransactions(),
    getUserAccounts(),
  ]);

  const accountsById = Object.fromEntries(
    (accounts || []).map((a) => [a.id, a])
  );

  const serialized = (transactions || []).map((t) => ({
    ...t,
    amount: typeof t.amount === "number" ? t.amount : Number(t.amount),
    date: t.date,
    accountName: accountsById[t.accountId]?.name,
  }));

  return (
    <div>
      <PageHeader
        title="Transactions"
        description="All income and expenses across your accounts."
        action={
          <Link href="/transaction/create">
            <Button className="gap-2 bg-blue-600 hover:bg-blue-700">
              <Plus className="h-4 w-4" />
              New Transaction
            </Button>
          </Link>
        }
      />

      {serialized.length === 0 ? (
        <Card className="bg-white">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 rounded-full bg-blue-50 p-4">
              <Receipt className="h-8 w-8 text-blue-600" />
            </div>
            <p className="text-lg font-semibold text-gray-900">
              No transactions yet
            </p>
            <p className="mt-1 max-w-sm text-sm text-gray-600">
              Add your first transaction or scan a receipt to get started.
            </p>
            <Link href="/transaction/create" className="mt-6">
              <Button className="gap-2 bg-blue-600 hover:bg-blue-700">
                <Plus className="h-4 w-4" />
                Add Transaction
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-white">
          <CardContent className="pt-6">
            <TransactionTable transactions={serialized} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
