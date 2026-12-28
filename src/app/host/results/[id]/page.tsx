import { redirect } from "next/navigation";
import { currentHost } from "@/server/http";
import Results from "./Results";

export const metadata = { title: "Uitslag" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const host = await currentHost();
  const { id } = await params;
  if (!host) redirect(`/host/login?next=/host/results/${id}`);
  return <Results sessionId={id} />;
}
