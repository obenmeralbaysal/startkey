import assert from "node:assert/strict";
import test from "node:test";

import {
  permissionChoice,
  permissionOverrideBody,
  permissionRowWritable,
  readOfficePermissionSettings,
} from "./office-permissions.ts";

test("permission settings keep default, override, effective, and locked", () => {
  const view = readOfficePermissionSettings({
    data: {
      can_manage: true,
      permissions: [{
        key: "publish_info.edit",
        label: "Yayın bilgileri",
        description: "Yayın bilgilerini düzenler.",
        roles: [
          { role_id: 1, role_name: "owner", role_label: "Ofis Sahibi", default: true, override: null, effective: true, locked: true },
          { role_id: 3, role_name: "agent", role_label: "Danışman", default: false, override: true, effective: true, locked: false },
          { role_id: 4, role_name: "office_manager", role_label: "Ofis Yöneticisi", default: false, override: false, effective: false, locked: false },
        ],
      }],
    },
  });
  assert.equal(view.canManage, true);
  assert.equal(view.readOnly, false);
  const [owner, agent, officeManager] = view.permissions[0].roles;
  assert.equal(owner.defaultAllowed, true);
  assert.equal(owner.override, null);
  assert.equal(owner.effective, true);
  assert.equal(owner.locked, true);
  assert.equal(permissionChoice(owner.override), "default");
  assert.equal(permissionRowWritable(view.canManage, owner.locked), false);
  assert.equal(agent.override, true);
  assert.equal(agent.effective, true);
  assert.equal(permissionChoice(agent.override), "open");
  assert.equal(permissionRowWritable(view.canManage, agent.locked), true);
  assert.equal(officeManager.override, false);
  assert.equal(officeManager.effective, false);
  assert.equal(permissionChoice(officeManager.override), "closed");
  assert.deepEqual(permissionOverrideBody("publish_info.edit", 3, "default"), {
    key: "publish_info.edit",
    role_id: 3,
    allowed: null,
  });
});

test("can_manage false keeps the permission settings read only", () => {
  const view = readOfficePermissionSettings({
    data: {
      can_manage: false,
      permissions: [{
        key: "publish_info.edit",
        label: "Yayın bilgileri",
        description: "",
        roles: [
          { role_id: 3, role_name: "agent", role_label: "Danışman", default: false, override: null, effective: false, locked: false },
        ],
      }],
    },
  });
  assert.equal(view.canManage, false);
  assert.equal(view.readOnly, true);
  assert.equal(permissionRowWritable(view.canManage, false), false);
  assert.equal(permissionRowWritable(false, view.permissions[0].roles[0].locked), false);
});
