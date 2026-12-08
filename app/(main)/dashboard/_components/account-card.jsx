"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight, PiggyBank, Wallet } from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import useFetch from "@/hooks/use-fetch";
import { updateDefaultAccount } from "@/actions/account";
import { toast } from "sonner";

const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function AccountCard({ account }) {
  const { name, type, balance, id, isDefault } = account;

  const {
    loading,
    fn: updateDefaultFn,
    data: updated,
    error,
  } = useFetch(updateDefaultAccount);

  const Icon = type === "SAVINGS" ? PiggyBank : Wallet;
  const accent = type === "SAVINGS" ? "bg-emerald-600" : "bg-blue-600";

  const handleDefaultChange = async (checked) => {
    if (isDefault) {
      toast.warning("You need at least one default account");
      return;
    }
    if (!checked) return;
    await updateDefaultFn(id);
  };

  useEffect(() => {
    if (updated?.success) toast.success("Default account updated");
  }, [updated]);

  useEffect(() => {
    if (error) toast.error(error.message || "Failed to update default account");
  }, [error]);

  return (
    <Card className="group relative overflow-hidden bg-white transition-shadow hover:shadow-md">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className={`rounded-lg p-2 ${accent}`}>
              <Icon className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold capitalize text-gray-900">
                {name}
              </p>
              <p className="text-xs text-gray-500">
                {type.charAt(0) + type.slice(1).toLowerCase()} account
              </p>
            </div>
          </div>

          <div
            className="flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {isDefault && (
              <Badge
                variant="secondary"
                className="bg-blue-50 text-blue-700 hover:bg-blue-50"
              >
                Default
              </Badge>
            )}
            <Switch
              checked={isDefault}
              onCheckedChange={handleDefaultChange}
              disabled={loading}
              aria-label="Set as default account"
            />
          </div>
        </div>

        <div className="mt-5">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Balance
          </p>
          <p className="mt-1 text-2xl font-semibold text-gray-900">
            {fmt(balance)}
          </p>
        </div>

        <Link
          href={`/account/${id}`}
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          View transactions
          <ArrowRight className="h-4 w-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
