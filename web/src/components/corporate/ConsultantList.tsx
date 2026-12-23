import { Breadcrumb } from "@/components/corporate/Breadcrumb";
import { DirectoryCard, DirectoryPagination } from "@/components/corporate/DirectoryCard";
import { DirectoryFilterBar } from "@/components/corporate/DirectoryFilterBar";
import { DirectorySearch } from "@/components/corporate/DirectorySearch";
import type { CorporatePayload } from "@/lib/corporate";

export function ConsultantList({ data, locale = "tr" }: { data: Extract<CorporatePayload, { kind: "consultant-list" }>; locale?: string }) {
  const ui = data.filter.ui;
  if (!ui) {
    return null;
  }
  const query = {
    q: data.filter.values.q ?? "",
    il: data.filter.values.il ?? "",
    ilce: data.filter.values.ilce ?? "",
    ofis: data.filter.values.ofis ?? "",
  };

  return (
    <>
      <Breadcrumb breadcrumb={data.breadcrumb} />
      <section className="agent-wrap [padding-top:calc(100px_*_var(--sk-scale,_1))] [padding-bottom:calc(100px_*_var(--sk-scale,_1))] max-md:[padding-top:calc(50px_*_var(--sk-scale,_1))] max-md:[padding-bottom:calc(50px_*_var(--sk-scale,_1))] md:max-lg:[padding-top:calc(70px_*_var(--sk-scale,_1))] md:max-lg:[padding-bottom:calc(70px_*_var(--sk-scale,_1))]">
        <div className="container">
          <DirectoryFilterBar
            mode="consultant"
            action={data.pagination.basePath}
            locale={locale}
            values={data.filter.values}
            places={data.filter.places ?? []}
            offices={data.filter.offices ?? []}
          />
          <DirectorySearch
            hideControls
            basePath={data.pagination.basePath}
            query={query}
            places={data.filter.places ?? []}
            offices={data.filter.offices ?? []}
            ui={ui}
            foundLabel={data.foundLabel}
            hasResults={data.hasResults}
            emptyLabel={data.emptyLabel ?? ""}
          >
            <div className="flex flex-wrap items-center [margin-bottom:calc(25px_*_var(--sk-scale,_1))]">
              <div className="w-full md:w-2/3">
                <div className="max-md:[margin-bottom:calc(20px_*_var(--sk-scale,_1))]">
                  <p>
                    <i className="flaticon-user" /> {data.foundLabel}
                  </p>
                </div>
              </div>
            </div>
            <div className="sk-dir-grid flex flex-wrap items-stretch justify-center">
              {data.items.map((item) => (
                <div className="sk-dir-cell box-border w-full px-[calc(12px*var(--sk-scale,1))] md:w-1/2 xl:w-1/3" key={`${item.variant}-${item.externalId}-${item.urlPath}`}>
                  <DirectoryCard item={item} />
                </div>
              ))}
            </div>
            {data.pagination.totalPages > 1 ? (
              <p className="sk-page-status">
                {ui.pageStatus.replace("{page}", String(data.pagination.pageIndex)).replace("{pages}", String(data.pagination.totalPages))}
              </p>
            ) : null}
            <DirectoryPagination
              pageIndex={data.pagination.pageIndex}
              totalPages={data.pagination.totalPages}
              basePath={data.pagination.basePath}
              searchQuery={data.pagination.searchQuery}
              pageParam="page"
            />
          </DirectorySearch>
        </div>
      </section>
    </>
  );
}
