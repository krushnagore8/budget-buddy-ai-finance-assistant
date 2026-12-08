import Link from "next/link";
import { Wallet } from "lucide-react";

const AuthLayout = ({ children }) => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 px-4 py-12">
      <Link
        href="/"
        className="mb-8 flex items-center gap-3 transition-opacity hover:opacity-80"
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-md">
          <Wallet className="h-6 w-6 text-white" />
        </div>
        <span className="text-2xl font-bold text-gray-900">Budget Buddy</span>
      </Link>
      {children}
    </div>
  );
};

export default AuthLayout;
