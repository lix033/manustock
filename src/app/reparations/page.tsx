import type { Metadata } from "next";
import { OperationsView } from "@/views/operations";

export const metadata: Metadata = { title: "Réparations" };

export default function Page() {
  return <OperationsView type="reparations" />;
}
