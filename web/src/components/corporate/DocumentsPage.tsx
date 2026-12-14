import { Breadcrumb } from "@/components/corporate/Breadcrumb";
import type { CorporatePayload } from "@/lib/corporate";
import type { Locale } from "@/lib/locales";
import type { CmsDocument } from "@/lib/site-cms";

const COPY = {
  tr: { empty: "Henüz doküman yok.", download: "İndir" },
  en: { empty: "No documents yet.", download: "Download" },
  de: { empty: "Noch keine Dokumente.", download: "Herunterladen" },
} as const;

function sizeLabel(size: number | null | undefined): string {
  if (!size || size < 0) return "";
  if (size < 1024) return `${size} B`;
  return `${Math.ceil(size / 1024)} KB`;
}

export function DocumentsPage({
  data,
  documents,
  locale,
}: {
  data: Extract<CorporatePayload, { kind: "documents" }>;
  documents: CmsDocument[];
  locale: Locale;
}) {
  const copy = COPY[locale] ?? COPY.tr;
  return (
    <>
      <Breadcrumb breadcrumb={data.breadcrumb} />
      <section className="container ptb-100">
        <h1>{data.heading}</h1>
        {documents.length === 0 ? <p>{copy.empty}</p> : null}
        <ul className="sk-doc-list">
          {documents.map((document) => (
            <li key={document.id}>
              <strong>{document.title}</strong>
              {document.category_name ? <span>{document.category_name}</span> : null}
              {document.document_date ? <span>{document.document_date}</span> : null}
              {sizeLabel(document.size) ? <span>{sizeLabel(document.size)}</span> : null}
              <a href={`/api/v1/site/documents/${document.id}/download`}>{copy.download}</a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
