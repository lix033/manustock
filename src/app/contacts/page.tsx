import type { Metadata } from "next";
import { ContactsView } from "@/views/contacts";

export const metadata: Metadata = { title: "Clients & fournisseurs" };

export default function Page() {
  return <ContactsView />;
}
