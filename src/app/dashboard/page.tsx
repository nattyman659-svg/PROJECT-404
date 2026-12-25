import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import DashboardClient from "@/components/DashboardClient";

async function DashboardGate() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return <DashboardClient userEmail={user.email} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070b12] text-slate-400 flex items-center justify-center text-sm">
          Loading PROJECT 404...
        </div>
      }
    >
      <DashboardGate />
    </Suspense>
  );
}