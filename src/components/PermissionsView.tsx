"use client";

import Link from "next/link";
import { useState } from "react";
import { can, PERMISSIONS, ROLE_PERMS, roleLabel } from "@/lib/format";
import { useHouse } from "@/lib/store";
import type { Permission, Role } from "@/lib/types";

const ROLES: { id: Role; blurb: string; tone: string }[] = [
  { id: "sales", blurb: "On the road. Phone, cloth, and the order book.", tone: "sales" },
  { id: "admin", blurb: "The desk. Catalog, orders, places, home bands.", tone: "admin" },
  { id: "user", blurb: "A customer login. Browse and write an order.", tone: "user" },
];

export function PermGrid({
  value,
  onChange,
  lockedSuper,
}: {
  value: Permission[];
  onChange: (next: Permission[]) => void;
  lockedSuper?: boolean;
}) {
  function toggle(perm: Permission) {
    if (lockedSuper && perm === "team") return;
    onChange(value.includes(perm) ? value.filter((item) => item !== perm) : [...value, perm]);
  }
  return (
    <div className="perm-grid">
      {PERMISSIONS.map((perm) => {
        const on = value.includes(perm.id) || (lockedSuper && perm.id === "team");
        const fixed = perm.id === "catalog" || (lockedSuper && perm.id === "team");
        return (
          <button
            key={perm.id}
            type="button"
            className={on ? "perm on" : "perm"}
            disabled={fixed}
            onClick={() => toggle(perm.id)}
            title={perm.hint}
          >
            <span className="perm-check" aria-hidden>
              {on ? "✓" : ""}
            </span>
            <strong>{perm.label}</strong>
            <small>{perm.hint}</small>
          </button>
        );
      })}
    </div>
  );
}

export function PermissionsView() {
  const { session, saveRolePerms, rolePerms } = useHouse();
  const [roleDraft, setRoleDraft] = useState<{ role: Role; perms: Permission[] } | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleNote, setRoleNote] = useState<string | null>(null);

  function rolePermsFor(role: Role): Permission[] {
    return rolePerms[role] ?? ROLE_PERMS[role] ?? [];
  }

  function startRole(role: Role) {
    setRoleDraft({ role, perms: [...rolePermsFor(role)] });
    setRoleError(null);
    setRoleNote(null);
  }

  async function saveRole() {
    if (!roleDraft) return;
    const message = await saveRolePerms({ [roleDraft.role]: roleDraft.perms });
    if (message) {
      setRoleError(message);
      return;
    }
    setRoleNote(`${roleLabel(roleDraft.role)} saved. Logins that follow this role pick it up within a minute.`);
    setRoleDraft(null);
  }

  if (!can(session, "team")) {
    return (
      <div>
        <header className="page-head">
          <p className="eyebrow">Permissions</p>
          <h1>Permissions</h1>
          <p className="lede">This page is for the super admin. Ask them to turn on the team permission.</p>
        </header>
      </div>
    );
  }

  return (
    <div className="perm-page">
      <header className="page-head">
        <p className="eyebrow">Super admin · one screen</p>
        <h1>Permissions</h1>
        <p className="lede">
          Set what each role can do. People who are not on custom permissions follow this. One login that needs something different stays on{" "}
          <Link href="/team">Team</Link>.
        </p>
      </header>

      <section className="perm-hero">
        <div>
          <p className="eyebrow">Always on</p>
          <h2>Super admin</h2>
          <p>Every permission, on the website and the app. This role cannot be narrowed.</p>
        </div>
        <div className="perm-chips">
          {PERMISSIONS.map((perm) => (
            <span key={perm.id} className="perm-chip on">
              {perm.label}
            </span>
          ))}
        </div>
      </section>

      <div className="role-board">
        {ROLES.map((role) => {
          const granted = rolePermsFor(role.id);
          const open = roleDraft?.role === role.id;
          return (
            <article key={role.id} className={`role-card ${role.tone}${open ? " open" : ""}`}>
              <header>
                <span className={`role-badge ${role.id}`}>{roleLabel(role.id)}</span>
                <strong>
                  {granted.length}
                  <small> / {PERMISSIONS.length}</small>
                </strong>
              </header>
              <p>{role.blurb}</p>
              <div className="perm-chips">
                {PERMISSIONS.map((perm) => (
                  <span key={perm.id} className={granted.includes(perm.id) ? "perm-chip on" : "perm-chip off"}>
                    {perm.label}
                  </span>
                ))}
              </div>
              <button type="button" className="btn primary" onClick={() => (open ? setRoleDraft(null) : startRole(role.id))}>
                {open ? "Close" : `Edit ${roleLabel(role.id).toLowerCase()}`}
              </button>
            </article>
          );
        })}
      </div>

      {roleDraft ? (
        <section className="panel perm-editor">
          <div className="panel-head">
            <h2>{roleLabel(roleDraft.role)} defaults</h2>
            <p>Tick what this role gets. Catalog stays on. Save once — every login following the role updates.</p>
          </div>
          <PermGrid value={roleDraft.perms} onChange={(next) => setRoleDraft({ ...roleDraft, perms: next })} />
          {roleError ? <p className="notice">{roleError}</p> : null}
          <div className="perm-editor-actions">
            <button className="btn primary" type="button" onClick={() => void saveRole()}>
              Save {roleLabel(roleDraft.role).toLowerCase()}
            </button>
            <button className="btn quiet" type="button" onClick={() => setRoleDraft(null)}>
              Cancel
            </button>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <div className="panel-head">
          <h2>Who can do what</h2>
          <p>Read this down the row. A filled cell means that role has the permission.</p>
        </div>
        <div className="perm-matrix-wrap">
          <table className="perm-matrix">
            <thead>
              <tr>
                <th>Permission</th>
                <th>Sales</th>
                <th>Admin</th>
                <th>Customer</th>
                <th>Super</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((perm) => (
                <tr key={perm.id}>
                  <th>
                    <strong>{perm.label}</strong>
                    <small>{perm.hint}</small>
                  </th>
                  {(["sales", "admin", "user", "super"] as Role[]).map((role) => {
                    const on = role === "super" || rolePermsFor(role).includes(perm.id);
                    return (
                      <td key={role}>
                        <span className={on ? "matrix-dot on" : "matrix-dot"}>{on ? "Yes" : "No"}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {roleNote ? <p className="gate-hint">{roleNote}</p> : null}
      </section>
    </div>
  );
}
