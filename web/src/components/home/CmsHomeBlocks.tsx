import type { CmsSuccessList, CmsTestimonial } from "@/lib/site-cms";

export function Testimonials({ items }: { items: CmsTestimonial[] }) {
  if (items.length === 0) return null;
  return (
    <section className="container ptb-100">
      <h2>Website Yorumları</h2>
      <div className="sk-split">
        {items.map((item) => (
          <article key={item.id}>
            {item.photo_url ? <img src={item.photo_url} alt="" width={96} height={96} /> : null}
            <h3>{item.full_name}</h3>
            {item.role_title ? <p>{item.role_title}</p> : null}
            <div className="cms" dangerouslySetInnerHTML={{ __html: item.body }} />
          </article>
        ))}
      </div>
    </section>
  );
}

export function SuccessLists({ items }: { items: CmsSuccessList[] }) {
  if (items.length === 0) return null;
  return (
    <section className="container ptb-100">
      <h2>Başarı Listeleri</h2>
      {items.map((list) => (
        <article key={list.id}>
          <h3>{list.title}</h3>
          <ol>
            {list.entries.map((entry, index) => (
              <li key={`${list.id}-${index}`}>
                <span>{entry.rank ?? index + 1}</span> {entry.name}
                {entry.office ? ` · ${entry.office}` : ""}
                {entry.metric ? ` · ${entry.metric}` : ""}
              </li>
            ))}
          </ol>
        </article>
      ))}
    </section>
  );
}
