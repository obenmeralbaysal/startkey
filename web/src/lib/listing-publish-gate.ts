export type PublishOffice = {
  activation_docs_required?: boolean | null;
};

/** Documents are required unless the office has explicitly turned the setting off. */
export function activationDocsRequired(office: PublishOffice | null | undefined): boolean {
  return office?.activation_docs_required !== false;
}

/** 6B: the confirm modal is only shown when documents are required. */
export function requiresPublishConfirm(office: PublishOffice | null | undefined): boolean {
  return activationDocsRequired(office);
}
