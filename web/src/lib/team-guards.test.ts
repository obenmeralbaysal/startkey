import assert from "node:assert/strict";
import test from "node:test";

import {
  canChangeRole,
  canRemoveMember,
  fillSlots,
  isLastOwner,
  isSelf,
  openRoleConfirm,
  roleAfterCancel,
  roleAfterConfirm,
  type RoleRef,
  type TeamMemberRef,
} from "./team-guards.ts";

const roles: RoleRef[] = [
  { id: "1", slug: "owner", label: "Ofis Sahibi" },
  { id: "2", slug: "agent", label: "Danışman" },
];

const owner: TeamMemberRef = { user_id: 1, role_slug: "owner", first_name: "Ada", last_name: "Üye" };
const otherOwner: TeamMemberRef = { user_id: 4, role: "broker", first_name: "Efe", last_name: "Üye" };
const agent: TeamMemberRef = { user_id: 3, role_slug: "agent", first_name: "Can", last_name: "Üye" };

test("self owner cannot be removed and cannot change their own role", () => {
  assert.equal(isSelf(owner, 1), true);
  assert.equal(canRemoveMember(owner, [owner, agent], 1, roles), false);
  assert.equal(canChangeRole(owner, 1, roles), false);
  assert.equal(canChangeRole(agent, 3, roles), true);
  assert.equal(canRemoveMember(agent, [owner, agent], 3, roles), false);
});

test("last owner cannot be removed; a second owner can", () => {
  assert.equal(isLastOwner(owner, [owner, agent], roles), true);
  assert.equal(canRemoveMember(owner, [owner, agent], 3, roles), false);
  assert.equal(isLastOwner(owner, [owner, otherOwner], roles), false);
  assert.equal(canRemoveMember(otherOwner, [owner, otherOwner], 1, roles), true);
  assert.equal(canRemoveMember(agent, [owner, agent], 1, roles), true);
});

test("owner label still protects the last owner when the role list is empty", () => {
  const labeled: TeamMemberRef = { user_id: 6, role_name: "Ofis Sahibi" };
  assert.equal(isLastOwner(labeled, [labeled, agent], []), true);
  assert.equal(canRemoveMember(labeled, [labeled, agent], 3, []), false);
  assert.equal(canChangeRole(labeled, 6, []), false);
});

test("owner is recognized from role id when the slug is absent", () => {
  const byId: TeamMemberRef = { id: 8, role_id: 1 };
  assert.equal(isLastOwner(byId, [byId, agent], roles), true);
  assert.equal(canRemoveMember(byId, [byId], 3, roles), false);
});

test("role change requires confirm; cancel keeps the previous role and confirm uses the next", () => {
  assert.equal(openRoleConfirm("2", "2"), null);
  assert.equal(openRoleConfirm("2", ""), null);
  const pending = openRoleConfirm("1", "2");
  assert.deepEqual(pending, { previousRoleId: "1", nextRoleId: "2" });
  assert.ok(pending);
  assert.equal(roleAfterCancel(pending), "1");
  assert.equal(roleAfterConfirm(pending), "2");
  assert.equal(
    fillSlots("Rol {old} → {new} olarak değiştirilsin mi?", { old: "Ofis Sahibi", new: "Danışman" }),
    "Rol Ofis Sahibi → Danışman olarak değiştirilsin mi?",
  );
  assert.equal(
    fillSlots("{name} ofisten çıkarılsın mı?", { name: "Ada Üye" }),
    "Ada Üye ofisten çıkarılsın mı?",
  );
});
