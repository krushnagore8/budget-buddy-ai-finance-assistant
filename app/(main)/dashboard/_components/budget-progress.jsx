"use client";

import { useState, useEffect } from "react";
import {
  Pencil,
  Loader2,
  Target,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Bell,
  Plus,
  X,
  Mail,
} from "lucide-react";
import useFetch from "@/hooks/use-fetch";
import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateBudget, setThresholds } from "@/actions/budget";
import { cn } from "@/lib/utils";

const PRESETS = [10000, 25000, 50000, 100000];

const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function statusFor(percent) {
  if (percent >= 90)
    return { label: "Over budget", color: "text-rose-700 bg-rose-50", icon: AlertTriangle, bar: "bg-rose-500" };
  if (percent >= 75)
    return { label: "Near limit", color: "text-amber-700 bg-amber-50", icon: TrendingUp, bar: "bg-amber-500" };
  return { label: "On track", color: "text-emerald-700 bg-emerald-50", icon: CheckCircle2, bar: "bg-emerald-500" };
}

export function BudgetProgress({
  initialBudget,
  currentExpenses,
  accountName,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(
    initialBudget?.amount?.toString() || ""
  );

  const {
    loading,
    fn: updateBudgetFn,
    data: updated,
    error,
  } = useFetch(updateBudget);

  const percent = initialBudget
    ? Math.min((currentExpenses / initialBudget.amount) * 100, 999)
    : 0;
  const remaining = initialBudget ? initialBudget.amount - currentExpenses : 0;
  const status = statusFor(percent);
  const StatusIcon = status.icon;

  const submit = async () => {
    const amount = parseFloat(draft);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }
    try {
      await updateBudgetFn(amount);
    } catch (e) {
      toast.error(e.message || "Failed to update budget");
    }
  };

  const cancel = () => {
    setDraft(initialBudget?.amount?.toString() || "");
    setIsEditing(false);
  };

  useEffect(() => {
    if (updated?.success) {
      setIsEditing(false);
      toast.success("Budget updated");
    }
  }, [updated]);

  useEffect(() => {
    if (error) toast.error(error.message || "Failed to update budget");
  }, [error]);

  return (
    <Card className="bg-white">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-600 p-2">
            <Target className="h-5 w-5 text-white" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold text-gray-900">
              Monthly Budget
            </CardTitle>
            <p className="mt-0.5 text-xs text-gray-500">
              {accountName ? `For ${accountName}` : "Default account"}
            </p>
          </div>
        </div>

        {initialBudget && !isEditing && (
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium",
                status.color
              )}
            >
              <StatusIcon className="h-3 w-3" />
              {status.label}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="text-blue-600 hover:bg-blue-50 hover:text-blue-700"
            >
              <Pencil className="mr-1 h-3.5 w-3.5" />
              Edit
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-6">
        {!initialBudget && !isEditing ? (
          <div className="rounded-lg border border-dashed border-gray-300 bg-slate-50 px-6 py-10 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50">
              <Target className="h-7 w-7 text-blue-600" />
            </div>
            <p className="text-base font-semibold text-gray-900">
              No monthly budget set
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-gray-600">
              Set a spending limit and we'll alert you when you're getting
              close.
            </p>
            <Button
              className="mt-5 bg-blue-600 hover:bg-blue-700"
              onClick={() => setIsEditing(true)}
            >
              Set Budget
            </Button>
          </div>
        ) : null}

        {initialBudget && !isEditing ? (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg border border-gray-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-gray-500">Budget</p>
                <p className="mt-1 text-lg font-semibold text-gray-900">
                  {fmt(initialBudget.amount)}
                </p>
              </div>
              <div className="rounded-lg border border-gray-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-gray-500">Spent</p>
                <p className="mt-1 text-lg font-semibold text-rose-600">
                  {fmt(currentExpenses)}
                </p>
              </div>
              <div className="rounded-lg border border-gray-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-gray-500">Remaining</p>
                <p
                  className={cn(
                    "mt-1 text-lg font-semibold",
                    remaining >= 0 ? "text-emerald-600" : "text-rose-600"
                  )}
                >
                  {fmt(remaining)}
                </p>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium text-gray-700">Usage</span>
                <span className="font-semibold text-gray-900">
                  {percent.toFixed(1)}%
                </span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    status.bar
                  )}
                  style={{ width: `${Math.min(percent, 100)}%` }}
                />
                {(initialBudget.thresholds || []).map((t) =>
                  t > 0 && t <= 100 ? (
                    <span
                      key={t}
                      title={`${t}% alert`}
                      className="absolute top-0 h-full w-px bg-gray-500/50"
                      style={{ left: `${t}%` }}
                    />
                  ) : null
                )}
              </div>
            </div>

            <ThresholdsEditor
              thresholds={initialBudget.thresholds || []}
              firedThisMonth={initialBudget.firedThisMonth || []}
            />
          </>
        ) : null}

        {isEditing ? (
          <div className="space-y-4 rounded-lg border border-gray-200 bg-slate-50 p-5">
            <div>
              <label className="text-sm font-medium text-gray-700">
                Monthly budget amount
              </label>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-sm font-medium text-gray-500">₹</span>
                <Input
                  type="number"
                  inputMode="decimal"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="e.g. 25000"
                  autoFocus
                  disabled={loading}
                  className="bg-white"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-gray-500">
                Quick presets
              </p>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setDraft(String(p))}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      draft === String(p)
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-gray-300 bg-white text-gray-700 hover:border-blue-400 hover:text-blue-700"
                    )}
                  >
                    {fmt(p)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="outline"
                onClick={cancel}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                onClick={submit}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Budget"
                )}
              </Button>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

const PRESET_THRESHOLDS = [50, 75, 80, 90, 100];

function ThresholdsEditor({ thresholds, firedThisMonth }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(thresholds);
  const [newValue, setNewValue] = useState("");

  const {
    loading,
    fn: saveFn,
    data: saved,
    error,
  } = useFetch(setThresholds);

  useEffect(() => {
    if (!editing) setDraft(thresholds);
  }, [thresholds, editing]);

  useEffect(() => {
    if (saved?.success) {
      setEditing(false);
      toast.success("Alert thresholds updated");
    }
  }, [saved]);

  useEffect(() => {
    if (error) toast.error(error.message || "Failed to update thresholds");
  }, [error]);

  const addValue = (raw) => {
    const v = Math.round(Number(raw));
    if (!Number.isFinite(v) || v <= 0 || v > 500) {
      toast.error("Enter a number between 1 and 500");
      return;
    }
    if (draft.includes(v)) {
      toast.warning(`${v}% is already in the list`);
      return;
    }
    if (draft.length >= 10) {
      toast.error("Maximum of 10 thresholds");
      return;
    }
    setDraft([...draft, v].sort((a, b) => a - b));
    setNewValue("");
  };

  const removeValue = (v) => setDraft(draft.filter((t) => t !== v));

  const save = async () => {
    if (draft.length === 0) {
      toast.error("Keep at least one threshold");
      return;
    }
    await saveFn(draft);
  };

  const display = editing ? draft : thresholds;
  const fired = new Set(firedThisMonth);

  return (
    <div className="rounded-lg border border-gray-200 bg-slate-50 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-blue-600" />
          <p className="text-sm font-medium text-gray-900">Email alerts</p>
          <span className="text-xs text-gray-500">
            ({display.length} threshold{display.length !== 1 ? "s" : ""})
          </span>
        </div>
        {!editing ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditing(true)}
            className="text-blue-600 hover:bg-blue-50 hover:text-blue-700"
          >
            <Pencil className="mr-1 h-3.5 w-3.5" />
            Edit
          </Button>
        ) : (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditing(false);
                setDraft(thresholds);
                setNewValue("");
              }}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={save}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Saving
                </>
              ) : (
                "Save"
              )}
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {display.map((t) => {
          const wasFired = fired.has(t);
          return (
            <span
              key={t}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium",
                wasFired
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-blue-200 bg-blue-50 text-blue-700"
              )}
              title={
                wasFired
                  ? `Already emailed this month at ${t}%`
                  : `Will email at ${t}%`
              }
            >
              {wasFired && <Mail className="h-3 w-3" />}
              {t}%
              {editing && (
                <button
                  type="button"
                  onClick={() => removeValue(t)}
                  className="ml-1 rounded-full p-0.5 hover:bg-rose-100 hover:text-rose-700"
                  aria-label={`Remove ${t}%`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          );
        })}

        {editing && (
          <div className="flex items-center gap-1">
            <Input
              type="number"
              inputMode="numeric"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (newValue) addValue(newValue);
                }
              }}
              placeholder="%"
              className="h-8 w-20 bg-white text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => newValue && addValue(newValue)}
              className="h-8 px-2"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
            <span className="text-xs text-gray-500">or pick:</span>
            {PRESET_THRESHOLDS.filter((p) => !draft.includes(p)).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => addValue(p)}
                className="rounded-full border border-gray-300 bg-white px-2 py-0.5 text-[11px] font-medium text-gray-600 hover:border-blue-400 hover:text-blue-700"
              >
                {p}%
              </button>
            ))}
          </div>
        )}
      </div>

      {!editing && (
        <p className="mt-2 text-[11px] text-gray-500">
          You'll get an email when your spending crosses each threshold (once
          per month). Green chips have already fired this month.
        </p>
      )}
    </div>
  );
}
