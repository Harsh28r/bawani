"use client";

import Link from "next/link";
import { useState } from "react";
import { can, inr, isToday, lineTotal, modeLabel, permLabel, PERMISSIONS, ROLE_PERMS, roleLabel } from "@/lib/format";
import { useHouse } from "@/lib/store";
import { houseKeyHeaders } from "@/lib/house-key";
import { useLivePings } from "@/lib/use-live";
import type { Permission, Person, Role } from "@/lib/types";

function PermGrid({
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
            <span className="perm-check" aria-hidden>{on ? "✓" : ""}</span>
            <strong>{perm.label}</strong>
            <small>{perm.hint}</small>
          </button>
        );
      })}
    </div>
  );
}

function permsOf(person: Person): Permission[] {
  return person.perms ?? PERMISSIONS.map((item) => item.id).filter((id) => can(person, id));
}

export function TeamView() {
  const { people, orders, session, addPerson, updatePerson, deletePerson, saveRolePerms, rolePerms } = useHouse();
  const { pings } = useLivePings();
  const [name, setName] = useState("");
  const [loginId, setLoginId] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [role, setRole] = useState<Role>("sales");
  const [pin, setPin] = useState("");
  const [perms, setPerms] = useState<Permission[]>(["catalog", "order", "share", "download", "orders"]);
  const [customPerms, setCustomPerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ name: string; phone: string; area: string; role: Role; pin: string; perms: Permission[]; custom: boolean } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editNote, setEditNote] = useState<string | null>(null);
  const [roleDraft, setRoleDraft] = useState<{ role: Role; perms: Permission[] } | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [roleNote, setRoleNote] = useState<string | null>(null);
  const sales = people.filter((person) => person.role === "sales");
  const customers = people.filter((person) => person.role === "user");
  const desk = people.filter((person) => person.role === "super" || person.role === "admin");
  const canTeam = can(session, "team");

  function startEdit(person: Person) {
    setEditing(person.id);
    setDraft({
      name: person.name,
      phone: person.phone,
      area: person.area,
      role: person.role,
      pin: person.pin,
      perms: permsOf(person),
      custom: !(person.permInherit ?? person.perms === undefined),
    });
    setEditError(null);
    setEditNote(null);
  }

  function rolePermsFor(role: Role): Permission[] {
    return rolePerms[role] ?? ROLE_PERMS[role] ?? [];
  }

  function startRoleDefaults(role: Role) {
    setRoleDraft({ role, perms: [...rolePermsFor(role)] });
    setRoleError(null);
    setRoleNote(null);
  }

  async function saveRoleDefaults() {
    if (!roleDraft) return;
    const message = await saveRolePerms({ [roleDraft.role]: roleDraft.perms });
    if (message) {
      setRoleError(message);
      return;
    }
    setRoleNote(`${roleLabel(roleDraft.role)} defaults saved — every login using them picks it up within a minute.`);
    setRoleDraft(null);
  }

  function removePerson(person: Person) {
    if (person.id === "super" || person.id === session?.id) return;
    if (!window.confirm(`Remove ${person.name}? They will not be able to sign in anymore.`)) return;
    const message = deletePerson(person.id);
    if (message) window.alert(message);
  }

  async function saveEdit(person: Person) {
    if (!draft) return;
    const isSuper = person.role === "super";
    const message = updatePerson(person.id, {
      name: draft.name,
      phone: draft.phone,
      area: draft.area,
      role: draft.role === "super" && person.role !== "super" ? person.role : draft.role,
      pin: draft.pin,
      perms: isSuper ? undefined : draft.custom ? draft.perms : null,
    });
    if (message) {
      setEditError(message);
      return;
    }
    try {
      await fetch("/api/logins", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
        body: JSON.stringify({
          phone: draft.phone,
          name: draft.name.trim(),
          role: draft.role,
          area: draft.area,
          pin: draft.pin || undefined,
          perms: isSuper ? undefined : draft.custom ? draft.perms : null,
        }),
      });
    } catch {
      /* the website copy is already saved */
    }
    setEditNote("Saved — every device picks it up within a minute.");
    setEditing(null);
    setDraft(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = addPerson({ name, phone, area, role, pin, loginId, perms: customPerms ? perms : undefined });
    if (message) {
      setError(message);
      setMade(null);
      return;
    }
    try {
      await fetch("/api/logins", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...houseKeyHeaders() },
        body: JSON.stringify({
          id: loginId.trim().toLowerCase() || undefined,
          name: name.trim(),
          role,
          phone,
          area,
          pin: pin || undefined,
          perms: customPerms ? perms : null,
        }),
      });
    } catch {
      /* the website login is already saved in this browser */
    }
    setMade(`${name.trim()} signs in with phone ${phone.trim()} and PIN ${pin.trim() || phone.replace(/\D/g, "").slice(-4)}.`);
    setName("");
    setLoginId("");
    setPhone("");
    setArea("");
    setPin("");
    setPerms(["catalog", "order", "share", "download", "orders"]);
    setCustomPerms(false);
    setError(null);
  }

  function personCard(person: Person, extra?: React.ReactNode) {
    const ping = pings.find((item) => item.salesId === person.id);
    const take = orders
      .filter((order) => order.salesId === person.id && isToday(order.at))
      .reduce((sum, order) => sum + lineTotal(order.lines), 0);
    const granted = permsOf(person);
    const initials = person.name
      .split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
    return (
      <article key={person.id} className="person-card-wrap">
        <div className="person-card">
          <span className={`person-avatar ${person.role}`} aria-hidden>{initials}</span>
          <div>
            <div className="person-name-row">
              <strong>{person.name}</strong>
              <span className={`role-badge ${person.role}`}>{roleLabel(person.role)}</span>
            </div>
            <p>
              {person.phone} · {person.area}
            </p>
            <small>
              {person.role === "sales"
                ? `${ping ? modeLabel(ping.mode) : "On the route"}${ping?.live ? " · live" : ""} · ${inr(take)} today`
                : person.role === "user"
                  ? `${granted.length} of ${PERMISSIONS.length} permissions`
                  : roleLabel(person.role)}
            </small>
            <div className="perm-chips">
              {granted.slice(0, 4).map((perm) => (
                <span key={perm} className="perm-chip">{permLabel(perm)}</span>
              ))}
              {granted.length > 4 ? <span className="perm-chip more">+{granted.length - 4} more</span> : null}
            </div>
          </div>
        </div>
        {extra}
      </article>
    );
  }

  if (!canTeam) {
    return (
      <div>
        <header className="page-head">
          <p className="eyebrow">Team</p>
          <h1>Team</h1>
          <p className="lede">Managing logins and permissions is off for this login. Ask the super admin for the team permission.</p>
        </header>
      </div>
    );
  }

  return (
    <div>
      <header className="page-head">
        <p className="eyebrow">Every login, every permission</p>
        <h1>Team</h1>
        <p className="lede">
          Sales and customers sign in with phone + PIN. Tick exactly what each login can do — it applies on the app and the website.
        </p>
      </header>
      <h2 className="section-label">The road · sales <span className="count">{sales.length}</span></h2>
      <div className="people">
        {sales.map((person) =>
          personCard(
            person,
            canTeam ? (
              <div className="person-actions">
                <Link href={`/team/${person.id}`}>Book</Link>
                <button type="button" className="text-btn" onClick={() => (editing === person.id ? setEditing(null) : startEdit(person))}>
                  {editing === person.id ? "Close" : "Edit"}
                </button>
                <button type="button" className="text-btn danger" onClick={() => removePerson(person)}>
                  Remove
                </button>
              </div>
            ) : null,
          ),
        )}
      </div>
      <h2 className="section-label">Customers <span className="count">{customers.length}</span></h2>
      <div className="people">
        {customers.length === 0 ? <p className="empty">No customer logins yet.</p> : null}
        {customers.map((person) =>
          personCard(
            person,
            canTeam ? (
              <div className="person-actions">
                <Link href={`/team/${person.id}`}>Book</Link>
                <button type="button" className="text-btn" onClick={() => (editing === person.id ? setEditing(null) : startEdit(person))}>
                  {editing === person.id ? "Close" : "Edit"}
                </button>
                <button type="button" className="text-btn danger" onClick={() => removePerson(person)}>
                  Remove
                </button>
              </div>
            ) : null,
          ),
        )}
      </div>
      <h2 className="section-label">The desk <span className="count">{desk.length}</span></h2>
      <div className="people desk">
        {desk.map((person) =>
          personCard(
            person,
            canTeam && person.id !== "super" ? (
              <div className="person-actions">
                <Link href={`/team/${person.id}`}>Book</Link>
                <button type="button" className="text-btn" onClick={() => (editing === person.id ? setEditing(null) : startEdit(person))}>
                  {editing === person.id ? "Close" : "Edit"}
                </button>
                <button type="button" className="text-btn danger" onClick={() => removePerson(person)}>
                  Remove
                </button>
              </div>
            ) : null,
          ),
        )}
      </div>
      {canTeam ? (
        <section className="panel">
          <div className="panel-head">
            <h2>Role defaults</h2>
            <p>
              Permissions every login gets automatically when its role is picked — new logins and anyone not using custom permissions.
              Super admin always has everything.
            </p>
          </div>
          {roleDraft ? (
            <>
              <p className="eyebrow" style={{ margin: "10px 0 8px" }}>
                {roleLabel(roleDraft.role)} defaults
              </p>
              <PermGrid
                value={roleDraft.perms}
                onChange={(next) => setRoleDraft({ ...roleDraft, perms: next })}
              />
              {roleError ? <p className="notice">{roleError}</p> : null}
              <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                <button className="btn primary" type="button" onClick={() => void saveRoleDefaults()}>
                  Save {roleLabel(roleDraft.role).toLowerCase()} defaults
                </button>
                <button className="btn quiet" type="button" onClick={() => setRoleDraft(null)}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <div className="role-defaults-summary">
              {(["sales", "admin", "user"] as Role[]).map((role) => (
                <div key={role} className="role-defaults-row">
                  <span className={`role-badge ${role}`}>{roleLabel(role)}</span>
                  <span className="perm-chips">
                    {rolePermsFor(role).map((perm) => (
                      <span key={perm} className="perm-chip">{permLabel(perm)}</span>
                    ))}
                  </span>
                  <button type="button" className="text-btn" style={{ marginLeft: "auto" }} onClick={() => startRoleDefaults(role)}>
                    Edit
                  </button>
                </div>
              ))}
              <p className="gate-hint" style={{ marginTop: 8 }}>
                Super admin always has every permission. {roleNote}
              </p>
            </div>
          )}
        </section>
      ) : null}
      {editing && draft ? (
        <section className="panel">
          <div className="panel-head">
            <div className="person-name-row">
              <h2>Edit {people.find((item) => item.id === editing)?.name}</h2>
              <span className={`role-badge ${people.find((item) => item.id === editing)?.role ?? "sales"}`}>
                {roleLabel(people.find((item) => item.id === editing)?.role ?? "sales")}
              </span>
            </div>
            <p>Phone + PIN is the login. Permissions apply on the app and this website.</p>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Name</span>
              <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <label className="field">
              <span>Phone · login</span>
              <input value={draft.phone} inputMode="tel" onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
            </label>
            <label className="field">
              <span>Area</span>
              <input value={draft.area} onChange={(event) => setDraft({ ...draft, area: event.target.value })} />
            </label>
            <label className="field">
              <span>Role</span>
              <select
                value={draft.role}
                onChange={(event) => setDraft({ ...draft, role: event.target.value as Role })}
                disabled={people.find((item) => item.id === editing)?.role === "super"}
              >
                <option value="sales">Sales</option>
                <option value="user">Customer</option>
                <option value="admin">Admin</option>
                {people.find((item) => item.id === editing)?.role === "super" ? <option value="super">Super admin</option> : null}
              </select>
            </label>
            <label className="field">
              <span>PIN</span>
              <input
                inputMode="numeric"
                maxLength={4}
                value={draft.pin}
                onChange={(event) => setDraft({ ...draft, pin: event.target.value.replace(/\D/g, "").slice(0, 4) })}
                placeholder="4 digits"
              />
            </label>
          </div>
          {people.find((item) => item.id === editing)?.role !== "super" ? (
          <div className="perm-inherit-row">
            <label className="perm-inherit">
              <input
                type="checkbox"
                checked={draft.custom}
                onChange={(event) => setDraft({ ...draft, custom: event.target.checked })}
              />
              <span>
                <strong>Custom permissions for this login</strong>
                <small>
                  {draft.custom
                    ? "This login uses the ticks below, not the role defaults."
                    : `Off — follows the ${roleLabel(draft.role)} defaults. Untick role defaults above to change them for everyone.`}
                </small>
              </span>
            </label>
          </div>
          ) : null}
          {draft.custom || people.find((item) => item.id === editing)?.role === "super" ? (
            <>
              <p className="eyebrow" style={{ margin: "14px 0 8px" }}>Permissions</p>
              <PermGrid
                value={draft.perms}
                onChange={(next) => setDraft({ ...draft, perms: next })}
                lockedSuper={people.find((item) => item.id === editing)?.role === "super"}
              />
            </>
          ) : (
            <div className="perm-chips" style={{ marginTop: 10 }}>
              {draft.perms.map((perm) => (
                <span key={perm} className="perm-chip">{permLabel(perm)}</span>
              ))}
            </div>
          )}
          {editError ? <p className="notice">{editError}</p> : null}
          {editNote ? <p className="gate-hint">{editNote}</p> : null}
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <button className="btn primary" type="button" onClick={() => void saveEdit(people.find((item) => item.id === editing)!)}>
              Save changes
            </button>
            <button className="btn quiet" type="button" onClick={() => { setEditing(null); setDraft(null); }}>
              Cancel
            </button>
          </div>
        </section>
      ) : null}
      {canTeam ? (
      <form className="panel" onSubmit={submit}>
        <div className="panel-head">
          <h2>Create a login</h2>
          <p>Phone number + 4-digit PIN is the login. Pick the permissions — they apply on the app and the website.</p>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="field">
            <span>Phone · login</span>
            <input value={phone} inputMode="tel" onChange={(event) => setPhone(event.target.value)} placeholder="98XXX XXXXX" />
          </label>
          <label className="field">
            <span>Login ID · optional</span>
            <input
              value={loginId}
              autoCapitalize="none"
              onChange={(event) => setLoginId(event.target.value.toLowerCase())}
              placeholder="auto from phone"
            />
          </label>
          <label className="field">
            <span>Area</span>
            <input value={area} onChange={(event) => setArea(event.target.value)} placeholder="Ring Road" />
          </label>
          <label className="field">
            <span>PIN · blank = last 4 of phone</span>
            <input
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="4 digits"
            />
          </label>
          <label className="field">
            <span>Role</span>
            <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
              <option value="sales">Sales</option>
              <option value="user">Customer</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        </div>
        <label className="perm-inherit" style={{ margin: "14px 0 8px" }}>
          <input type="checkbox" checked={customPerms} onChange={(event) => setCustomPerms(event.target.checked)} />
          <span>
            <strong>Custom permissions</strong>
            <small>Off — this login follows the {roleLabel(role)} defaults. Change them above and everyone on that role updates.</small>
          </span>
        </label>
        {customPerms ? (
          <>
            <p className="eyebrow" style={{ margin: "0 0 8px" }}>Permissions</p>
            <PermGrid value={perms} onChange={setPerms} />
          </>
        ) : null}
        {error ? <p className="notice">{error}</p> : null}
        {made ? <p className="gate-hint">{made}</p> : null}
        <button className="btn primary" type="submit">
          Create login
        </button>
      </form>
      ) : null}
    </div>
  );
}
