import type { Metadata } from "next";
import { PlusView } from "@/views/plus";

export const metadata: Metadata = { title: "Menu" };

export default function Page() {
  return <PlusView />;
}
