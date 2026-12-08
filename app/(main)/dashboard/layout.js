import { Suspense } from "react";
import { BarLoader } from "react-spinners";
import DashboardPage from "./page";

export default function Layout() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <BarLoader width={"100%"} color="#2563eb" />
        </div>
      }
    >
      <DashboardPage />
    </Suspense>
  );
}
