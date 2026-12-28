import { redirect } from "next/navigation";
import { currentHost } from "@/server/http";
import Dashboard from "./Dashboard";

export const metadata = { title: "Quizmaster" };
export const dynamic = "force-dynamic";

export default async function HostPage() {
  const host = await currentHost();
  if (!host) redirect("/host/login");
  return <Dashboard hostName={host.name} />;
}
