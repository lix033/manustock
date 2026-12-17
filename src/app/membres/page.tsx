import type { Metadata } from "next";
import { MembresView } from "@/views/membres";

export const metadata: Metadata = { title: "Membres" };

export default function Page() {
  return <MembresView />;
}
