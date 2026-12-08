import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { getUserAccounts } from "@/actions/dashboard";
import { defaultCategories } from "@/data/categories";
import { getTransaction } from "@/actions/transaction";
import { Card, CardContent } from "@/components/ui/card";
import { AddTransactionForm } from "../_components/transaction-form";

export default async function AddTransactionPage({ searchParams }) {
  const accounts = await getUserAccounts();
  const params = await searchParams;
  const editId = params?.edit;

  let initialData = null;
  if (editId) {
    initialData = await getTransaction(editId);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>

      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900 md:text-3xl">
          {editId ? "Edit Transaction" : "Add Transaction"}
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          {editId
            ? "Update the details below."
            : "Record an income or expense, or scan a receipt to autofill."}
        </p>
      </div>

      <Card className="bg-white">
        <CardContent className="p-6 md:p-8">
          <AddTransactionForm
            accounts={accounts || []}
            categories={defaultCategories}
            editMode={!!editId}
            initialData={initialData}
          />
        </CardContent>
      </Card>
    </div>
  );
}
