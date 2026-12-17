import type { Metadata } from "next";
import { ParametresView } from "@/views/parametres";

export const metadata: Metadata = { title: "Paramètres" };

export default function Page() {
  return <ParametresView />;
}
