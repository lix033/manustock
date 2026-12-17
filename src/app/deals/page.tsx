import type { Metadata } from "next";
import { OperationsView } from "@/views/operations";

export const metadata: Metadata = { title: "Deals" };

export default function Page() {
  return <OperationsView type="deals" />;
}
