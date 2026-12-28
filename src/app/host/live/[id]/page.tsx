import { redirect } from "next/navigation";
import { currentHost } from "@/server/http";
import LiveApp from "./LiveApp";

export const metadata = { title: "Regiepaneel" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const host = await currentHost();
  const { id } = await params;
  if (!host) redirect(`/host/login?next=/host/live/${id}`);
  return <LiveApp sessionId={id} />;
}
