"use client";

import { BulkScreen } from "@/components/portal/desk/p12/bulk";
import { EmailScreen } from "@/components/portal/desk/p12/email";
import { MessagesScreen } from "@/components/portal/desk/p12/messages";
import { ErrorNote } from "@/components/portal/common";
import { roleOf } from "@/components/portal/office/access";
import { useOffice } from "@/components/portal/office/ui";
import { canSendOfficeBulk } from "@/lib/p12-bulk";

export function OfficeBulkScreen() {
  const { office } = useOffice();
  if (!canSendOfficeBulk(roleOf(office))) {
    return <ErrorNote message="Bu sekmeye erişiminiz yok." />;
  }
  return <BulkScreen mode="office" />;
}

export function OfficeMessagesScreen() {
  return <MessagesScreen />;
}

export function OfficeEmailScreen() {
  return <EmailScreen />;
}
