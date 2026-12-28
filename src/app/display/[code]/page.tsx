import DisplayApp from "./DisplayApp";
import { notFound } from "next/navigation";

export const metadata = { title: "Presentatiescherm", robots: { index: false } };

export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ k?: string }> }) {
  const { code } = await params;
  const { k } = await searchParams;
  if (!/^\d{6}$/.test(code)) notFound();
  return <DisplayApp code={code} displayKey={k ?? ""} />;
}
