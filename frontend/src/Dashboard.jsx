import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, ListChecks } from "lucide-react";
import { api } from "./api";

export default function Dashboard({ user, admin = false }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [query, setQuery] = useState("");
  const path = admin ? "members/" : "tasks/";
  useEffect(() => {
    api(path)
      .then(setItems)
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, [path]);

  async function change(method, id, body) {
    setError("");
    setBusy(true);
    try {
      const updated = await api(id ? path + id + "/" : path, method, body);
      setItems((current) => {
        if (method === "POST") return [updated, ...current];
        if (method === "DELETE") return current.filter((x) => x.id !== id);
        return current.map((x) => (x.id === id ? { ...x, ...updated } : x));
      });
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = form.elements.title.value.trim();
    if (!title) return setError("Enter a study task.");
    if (await change("POST", null, { title })) form.reset();
  }
  const count = items.filter((item) =>
    admin ? item.is_active : item.done,
  ).length;
  const visible = admin
    ? items.filter((x) =>
        (x.username + " " + x.email)
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
    : items;
  return (
    <main className="desk">
      <article>
        <div>
          <small>{admin ? "ADMIN DASHBOARD" : "MY DASHBOARD"}</small>
          <h2>
            {admin ? "Member directory" : "Hello, " + user.username + "!"}
          </h2>
          <span>
            {admin
              ? "Manage access to StudyDesk."
              : "What would you like to learn today?"}
          </span>
        </div>
        <div className="score">
          <b>
            {count} / {items.length}
          </b>
          {admin ? "Active accounts" : "Tasks complete"}
          <progress value={count} max={items.length || 1} />
        </div>
      </article>
      <section>
        <h3>
          <ListChecks />
          {admin ? "All members" : "My study list"}
        </h3>
        {admin ? (
          <input
            aria-label="Search members"
            placeholder="Search by username or email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        ) : (
          <form className="add" onSubmit={add}>
            <input
              name="title"
              placeholder="e.g. Practice Django serializers"
              aria-label="New task"
              required
              maxLength={120}
            />
            <button disabled={busy}>
              <Plus /> Add
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        {!visible.length && (
          <p>
            {busy
              ? "Loading…"
              : error
                ? ""
                : admin
                  ? "No matching members."
                  : "Your list is empty. Add a task above to get started."}
          </p>
        )}
        {visible.map((x) =>
          admin ? (
            <div className="row" key={x.id}>
              <div className="grow">
                <b>{x.username}</b>
                <p>{x.email}</p>
              </div>
              <small>
                {x.is_staff ? "Admin" : x.is_active ? "Active" : "Inactive"}
              </small>
              {!x.is_staff && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Change access for " + x.username + "?"))
                      change("PATCH", x.id, { is_active: !x.is_active });
                  }}
                >
                  {x.is_active ? "Disable" : "Enable"}
                </button>
              )}
            </div>
          ) : (
            <div className="row" key={x.id}>
              <label className="grow">
                <input
                  type="checkbox"
                  checked={x.done}
                  disabled={busy}
                  onChange={() => change("PATCH", x.id, { done: !x.done })}
                />
                {x.done ? <s>{x.title}</s> : x.title}
              </label>
              <button
                className="icon"
                aria-label="Edit"
                disabled={busy}
                onClick={() => {
                  const title = window.prompt("Edit task", x.title);
                  if (title !== null) change("PATCH", x.id, { title });
                }}
              >
                <Pencil />
              </button>
              <button
                className="icon"
                aria-label="Delete"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Delete this task?"))
                    change("DELETE", x.id);
                }}
              >
                <Trash2 />
              </button>
            </div>
          ),
        )}
      </section>
    </main>
  );
}
