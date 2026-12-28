import PlayerApp from "./PlayerApp";
import { notFound } from "next/navigation";

export const metadata = { title: "Meespelen" };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^\d{6}$/.test(code)) notFound();
  return <PlayerApp code={code} />;
}
