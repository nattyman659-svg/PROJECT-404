import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

async function HomeGate() {
  const user = await getSessionUser();
  redirect(user ? "/dashboard" : "/login");
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#070b12] text-slate-400 flex items-center justify-center text-sm">
          Connecting to PROJECT 404...
        </div>
      }
    >
      <HomeGate />
    </Suspense>
  );
}