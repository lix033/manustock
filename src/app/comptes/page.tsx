import type { Metadata } from "next";
import { ComptesView } from "@/views/comptes";

export const metadata: Metadata = { title: "Comptes" };

export default function Page() {
  return <ComptesView />;
}
