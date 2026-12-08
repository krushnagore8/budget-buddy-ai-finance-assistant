import { getUserAccounts } from "@/actions/dashboard";
import { CreateAccountDrawer } from "@/components/create-account-drawer";
import { AccountCard } from "../dashboard/_components/account-card";
import { PageHeader } from "../_components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus } from "lucide-react";

export default async function AccountsPage() {
  const accounts = (await getUserAccounts()) || [];

  return (
    <div>
      <PageHeader
        title="Accounts"
        description="Manage your bank, savings, and cash accounts."
        action={
          <CreateAccountDrawer>
            <Button className="gap-2 bg-blue-600 hover:bg-blue-700">
              <Plus className="h-4 w-4" />
              New Account
            </Button>
          </CreateAccountDrawer>
        }
      />

      {accounts.length === 0 ? (
        <CreateAccountDrawer>
          <Card className="cursor-pointer border-2 border-dashed border-gray-300 bg-white transition-colors hover:border-blue-400">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-4 rounded-full bg-blue-50 p-4">
                <Plus className="h-8 w-8 text-blue-600" />
              </div>
              <p className="text-lg font-semibold text-gray-900">
                Create your first account
              </p>
              <p className="mt-1 max-w-sm text-sm text-gray-600">
                Add a bank, savings, or cash account to start tracking
                transactions and setting budgets.
              </p>
            </CardContent>
          </Card>
        </CreateAccountDrawer>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((account) => (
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
      )}
    </div>
  );
}
