import type { Metadata } from "next";
import { OperationsView } from "@/views/operations";

export const metadata: Metadata = { title: "Ventes" };

export default function Page() {
  return <OperationsView type="ventes" />;
}
