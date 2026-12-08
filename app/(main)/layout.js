import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Sidebar } from "./_components/sidebar";
import { Topbar } from "./_components/topbar";
import { checkUser } from "@/lib/checkUser";

export default async function MainLayout({ children }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  await checkUser();

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <div className="md:pl-64">
        <Topbar />
        <main className="mx-auto w-full max-w-7xl px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
