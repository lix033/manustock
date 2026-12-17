import type { Metadata } from "next";
import { InventaireView } from "@/views/inventaire";

export const metadata: Metadata = { title: "Inventaire" };

export default function Page() {
  return <InventaireView />;
}
