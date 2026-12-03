import { Breadcrumb } from "@/components/corporate/Breadcrumb";
import type { CorporatePayload } from "@/lib/corporate";
import type { CmsDocument } from "@/lib/site-cms";

function sizeLabel(size: number | null | undefined): string {
  if (!size || size < 0) return "";
  if (size < 1024) return `${size} B`;
  return `${Math.ceil(size / 1024)} KB`;
}

export function DocumentsPage({
  data,
  documents,
}: {
  data: Extract<CorporatePayload, { kind: "documents" }>;
  documents: CmsDocument[];
}) {
  return (
    <>
      <Breadcrumb breadcrumb={data.breadcrumb} />
      <section className="container ptb-100">
        <h1>{data.heading}</h1>
        {documents.length === 0 ? <p>Henüz doküman yok.</p> : null}
        <ul className="sk-doc-list">
          {documents.map((document) => (
            <li key={document.id}>
              <strong>{document.title}</strong>
              {document.category_name ? <span>{document.category_name}</span> : null}
              {document.document_date ? <span>{document.document_date}</span> : null}
              {sizeLabel(document.size) ? <span>{sizeLabel(document.size)}</span> : null}
              <a href={`/api/v1/site/documents/${document.id}/download`}>İndir</a>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
