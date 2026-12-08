import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BarLoader } from "react-spinners";

import { getAccountWithTransactions } from "@/actions/account";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TransactionTable } from "../_components/transaction-table";
import { AccountChart } from "../_components/account-chart";

const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default async function AccountPage({ params }) {
  const { id } = await params;
  const accountData = await getAccountWithTransactions(id);

  if (!accountData) notFound();

  const { transactions, ...account } = accountData;

  return (
    <div className="space-y-6">
      <Link
        href="/accounts"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to accounts
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold capitalize tracking-tight text-gray-900 md:text-3xl">
              {account.name}
            </h1>
            {account.isDefault && (
              <Badge
                variant="secondary"
                className="bg-blue-50 text-blue-700 hover:bg-blue-50"
              >
                Default
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-gray-600">
            {account.type.charAt(0) + account.type.slice(1).toLowerCase()}{" "}
            account · {account._count.transactions} transactions
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Balance
          </p>
          <p className="text-2xl font-semibold text-gray-900">
            {fmt(account.balance)}
          </p>
        </div>
      </div>

      <Suspense
        fallback={
          <BarLoader className="mt-4" width={"100%"} color="#2563eb" />
        }
      >
        <AccountChart transactions={transactions} />
      </Suspense>

      <Card className="bg-white">
        <CardContent className="pt-6">
          <Suspense
            fallback={
              <BarLoader className="mt-4" width={"100%"} color="#2563eb" />
            }
          >
            <TransactionTable transactions={transactions} />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
