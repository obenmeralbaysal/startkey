"use client";

import { ContactEditor } from "@/components/portal/office/screens/contacts-rx/editor";
import { ContactsListScreen } from "@/components/portal/office/screens/contacts-rx/list";

export function ContactList() {
  return <ContactsListScreen />;
}

export function ContactForm() {
  return <ContactEditor />;
}

export function ContactDetail({ id }: { id: string }) {
  return <ContactEditor id={id} />;
}
