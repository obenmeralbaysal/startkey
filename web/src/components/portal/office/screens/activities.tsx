"use client";

import { useState, type FormEvent } from "react";

import { OfficeError, officeCall } from "@/components/portal/office/api";
import { useOfficeList } from "@/components/portal/office/screens/p11-data";
import { P11Table } from "@/components/portal/office/screens/p11-table";
import { PageFrame, useOffice } from "@/components/portal/office/ui";
import { EmptyState, ErrorNote, ExportButton, FilterBar, usePersistentFilters } from "@/components/portal/common";
import {
  ACTIVITY_TABS,
  activityListPath,
  activityTabLabel,
  expenseLabel,
  formatStamp,
  isActivityTab,
  localInputToApi,
  namedOptions,
  recordList,
  type ActivityTab,
} from "@/lib/calendar-p11";

const DEFAULTS = { tab: "portfolio", from: "", to: "", category: "", user_id: "", q: "" };
const tap = { minHeight: "var(--tap)", minWidth: "var(--tap)" } as const;
const COLUMNS = ["İşlem Tarihi", "Portföy", "Referans No", "Kategori", "Kategori Detay", "Aktivite Sahibi", "Oluşturan", "Masraf"] as const;

export function Activities() {
  const { officeId, notice } = useOffice();
  const filters = usePersistentFilters("office-activities", DEFAULTS);
  const tab: ActivityTab = isActivityTab(filters.values.tab) ? filters.values.tab : "portfolio";
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const contacts = useOfficeList(tab === "customer" || open ? "contacts?limit=100" : "");
  const portfolios = useOfficeList(tab === "portfolio" || open ? "portfolios?limit=100" : "");
  const activityTypes = useOfficeList(tab === "office" ? "activity-types" : "");
  const team = useOfficeList("team");
  const categories = activityTypeOptions(activityTypes.data);
  const officeReady = tab === "office" && !activityTypes.loading && !activityTypes.error;
  const officeCategory = categories.some((option) => option.label === filters.values.category) ? filters.values.category : "";
  const categoryForList = officeReady ? officeCategory : filters.values.category;
  const list = useOfficeList(activityListPath({ ...filters.values, tab, category: categoryForList }));
  const rows = recordList(list.data);
  const people = namedOptions(contacts.data);
  const homes = namedOptions(portfolios.data);
  const staff = namedOptions(team.data, ["user_id", "id"]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const contactId = String(form.get("contact_id") ?? "");
    if (tab === "customer" && !/^\d+$/.test(contactId)) {
      setError("Müşteri aktivitesinde ilişkili kişi zorunludur. Kişiyi seçip tekrar kaydedin.");
      return;
    }
    if (tab === "portfolio" && !/^\d+$/.test(String(form.get("portfolio_id") ?? ""))) {
      setError("Portföy aktivitesinde portföy zorunludur. Portföyü seçip tekrar kaydedin.");
      return;
    }
    if (tab === "office" && !text(form.get("category"))) {
      setError("Ofis aktivitesinde kategori seçin.");
      return;
    }
    setError("");
    try {
      await officeCall("activities", officeId, {
        method: "POST",
        body: {
          tab,
          category: form.get("category"),
          category_detail: text(form.get("category_detail")),
          occurred_at: form.get("occurred_at") ? localInputToApi(String(form.get("occurred_at"))) : undefined,
          portfolio_id: numberOr(form.get("portfolio_id")),
          contact_id: numberOr(form.get("contact_id")),
          expense_amount: money(text(form.get("expense_amount"))),
          expense_currency: text(form.get("expense_currency")),
        },
      });
      notice("Aktivite kaydedildi.");
      setOpen(false);
      list.reload();
    } catch (caught) {
      setError(caught instanceof OfficeError ? caught.message : "Aktivite kaydedilemedi. Zorunlu alanları doldurup tekrar deneyin.");
    }
  }

  return (
    <PageFrame title="Tamamlanmış Aktiviteler" action={<button className="glass-btn" type="button" style={tap} onClick={() => setOpen(true)}>Yeni aktivite</button>}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {ACTIVITY_TABS.map((item) => (
          <button key={item} className={tab === item ? "glass-btn" : "glass-btn-lite"} type="button" style={tap} onClick={() => filters.setValues({ ...filters.values, tab: item })}>
            {activityTabLabel(item)}
          </button>
        ))}
      </div>
      {tab === "office" ? <ActivityTypeStatus loading={activityTypes.loading} error={activityTypes.error} empty={officeReady && categories.length === 0} onRetry={activityTypes.reload} /> : null}
      {open ? (
        <form className="glass-form" onSubmit={(event) => void save(event)}>
          <h3>Yeni aktivite</h3>
          <p className="glass-muted">{activityTabLabel(tab)}</p>
          {tab === "office" ? (
            categories.length > 0 ? (
              <label style={tap}>Kategori
                <select name="category" required defaultValue="" style={tap}>
                  <option value="">Seçin</option>
                  {categories.map((option) => <option key={option.id} value={option.label}>{option.label}</option>)}
                </select>
              </label>
            ) : null
          ) : <input name="category" placeholder="Kategori" required style={tap} />}
          <input name="category_detail" placeholder="Kategori Detay" style={tap} />
          <input name="occurred_at" type="datetime-local" style={tap} />
          {tab === "portfolio" ? (
            <label style={tap}>Portföy
              <select name="portfolio_id" required style={tap}>
                <option value="">Seçin</option>
                {homes.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          ) : null}
          {tab === "customer" ? (
            <label style={tap}>İlişkili kişi
              <select name="contact_id" required style={tap}>
                <option value="">Seçin</option>
                {people.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          ) : null}
          <input name="expense_amount" inputMode="decimal" placeholder="Masraf" style={tap} />
          <input name="expense_currency" placeholder="Para birimi" maxLength={3} style={tap} />
          <button className="glass-btn" type="submit" style={tap}>Kaydet</button>
        </form>
      ) : null}
      <FilterBar filterKey="office-activities" defaults={DEFAULTS}>
        {() => (
          <div className="glass-fields" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <input type="date" aria-label="Başlangıç" style={tap} value={filters.values.from} onChange={(event) => filters.setValues({ ...filters.values, from: event.target.value })} />
            <input type="date" aria-label="Bitiş" style={tap} value={filters.values.to} onChange={(event) => filters.setValues({ ...filters.values, to: event.target.value })} />
            {tab === "office" ? (
              categories.length > 0 ? (
                <select aria-label="Kategori" style={tap} value={officeCategory} onChange={(event) => filters.setValues({ ...filters.values, category: event.target.value })}>
                  <option value="">Kategori</option>
                  {categories.map((option) => <option key={option.id} value={option.label}>{option.label}</option>)}
                </select>
              ) : null
            ) : (
              <input aria-label="Kategori" placeholder="Kategori" style={tap} defaultValue={filters.values.category} onBlur={(event) => filters.setValues({ ...filters.values, category: event.target.value })} />
            )}
            <select aria-label="Kullanıcı" style={tap} value={filters.values.user_id} onChange={(event) => filters.setValues({ ...filters.values, user_id: event.target.value })}>
              <option value="">Kullanıcı</option>
              {staff.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
            <input aria-label="Arama" placeholder="Arama" style={tap} defaultValue={filters.values.q} onBlur={(event) => filters.setValues({ ...filters.values, q: event.target.value })} />
          </div>
        )}
      </FilterBar>
      {error ? <ErrorNote message={error} /> : null}
      {list.error ? <ErrorNote message={list.error} onRetry={list.reload} /> : null}
      {list.loading ? <p className="glass-muted">Yükleniyor</p> : null}
      {!list.loading && !list.error && rows.length === 0 ? <EmptyState message="Bu sekmede tamamlanmış aktivite yok." hint="Yeni aktivite ile kayıt ekleyin." /> : null}
      {rows.length > 0 ? (
        <>
          <ExportButton
            report="tamamlanmis-aktiviteler"
            columns={[
              { key: "occurred_at", label: "İşlem Tarihi" },
              { key: "portfolio", label: "Portföy" },
              { key: "reference_no", label: "Referans No" },
              { key: "category", label: "Kategori" },
              { key: "category_detail", label: "Kategori Detay" },
              { key: "owner", label: "Aktivite Sahibi" },
              { key: "created_by", label: "Oluşturan" },
              { key: "expense", label: "Masraf" },
            ]}
            rows={rows.map((row) => ({
              occurred_at: typeof row.occurred_at === "string" ? formatStamp(row.occurred_at) : "",
              portfolio: textOf(row.portfolio),
              reference_no: textOf(row.reference_no),
              category: textOf(row.category),
              category_detail: textOf(row.category_detail),
              owner: textOf(row.owner),
              created_by: textOf(row.created_by),
              expense: expenseLabel(row.expense_amount, row.expense_currency),
            }))}
          />
          <P11Table
            columns={COLUMNS}
            rows={rows.map((row) => ({
              id: textOf(row.id) || `${textOf(row.reference_no)}-${textOf(row.occurred_at)}`,
              cells: [
                typeof row.occurred_at === "string" ? formatStamp(row.occurred_at) : "",
                textOf(row.portfolio),
                textOf(row.reference_no),
                textOf(row.category),
                textOf(row.category_detail),
                textOf(row.owner),
                textOf(row.created_by),
                expenseLabel(row.expense_amount, row.expense_currency),
              ],
            }))}
          />
        </>
      ) : null}
    </PageFrame>
  );
}

function activityTypeOptions(payload: unknown): Array<{ id: string; label: string }> {
  return recordList(payload).flatMap((row) => {
    const id = textOf(row.id);
    const label = textOf(row.name) || textOf(row.title);
    if (!id || !label) return [];
    return [{ id, label }];
  });
}

function ActivityTypeStatus({ loading, error, empty, onRetry }: { loading: boolean; error: string; empty: boolean; onRetry: () => void }) {
  if (loading) return <p className="glass-muted">Aktivite türleri yükleniyor.</p>;
  if (error) return <ErrorNote message={error} onRetry={onRetry} />;
  if (empty) return <EmptyState message="Aktivite türü yok." hint="Ofis aktivitesi için tanımlı kategori bulunmuyor." />;
  return null;
}

function money(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function text(value: FormDataEntryValue | null): string | undefined {
  const next = String(value ?? "").trim();
  return next || undefined;
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

function numberOr(value: FormDataEntryValue | null): number | undefined {
  const next = String(value ?? "").trim();
  if (!/^\d+$/.test(next)) return undefined;
  return Number(next);
}
