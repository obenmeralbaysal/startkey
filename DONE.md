# #2182 Y3 — Ekip Çıkar / rol onayı

## Files

- `web/src/components/portal/office/team-settings.tsx`
- `web/src/components/portal/office/ui.tsx` (`ConfirmDialog` shared with `ConfirmButton`; optional cancel callback)
- `web/src/lib/team-guards.ts`
- `web/src/lib/team-guards.test.ts`
- `web/src/content/portal-ux.ts` (tr / en / de strings)
- `docs/CHANGELOG.md`

## Behavior

- **Çıkar** opens one confirm before `DELETE team/{id}`. Copy: «{name} ofisten çıkarılsın mı?». Confirm deletes, toasts «Kaydedildi.», reloads the list. Cancel (button, backdrop, Escape) toasts «İşlem iptal edildi.» and sends nothing.
- Team delete in this repo has no portfolio-reassignment field. The modal does not add an assignee select.
- The signed-in user has no Çıkar on their own row. The only remaining owner (slug `owner` / `broker`, role id, or owner label) has no Çıkar.
- The owner’s own row has no role `<select>` (label only). Other rows keep the select.
- Role `<select>` does not PUT on change. One confirm: «Rol {old} → {new} olarak değiştirilsin mi?». Confirm sends `PUT team/{id}` `{ role_id }`, then toast and reload. Cancel restores the previous role, toasts, and sends nothing.
- Branch / şube still saves immediately. Add-member is unchanged. No extra confirm on filters or daily edits.
- Bulk-rate checkboxes in the same table have an accessible name (`Toplu oran` + display name). Role selects keep `aria-label` from the role label.
- Dialog title stays the existing confirm chrome: «Emin misiniz?».

## How to test

`web/node_modules` is not installed here; do not install just for this note.

```bash
cd web
node --test src/lib/team-guards.test.ts
```

5 tests, all passed in this worktree (self owner, last owner, owner label, role id, confirm/cancel state). Fake name used: «Ada Üye».

With a box that already has `node_modules`, open `/portal/office` team settings as an owner:

1. Çıkar on another member → cancel → no network DELETE, cancel toast, row stays.
2. Çıkar → confirm → DELETE, success toast, row gone.
3. Own row: no Çıkar. If you are the only owner, that row also has no Çıkar and no role select.
4. Change another member’s role → cancel → select returns, no PUT. Confirm → PUT `role_id` only.
5. Change branch → still one PUT, no confirm.
