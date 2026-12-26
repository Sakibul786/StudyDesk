import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
} from "react-router-dom";
import { LogOut } from "lucide-react";
import { api, hasSession, logout } from "./api";
import Auth, { Brand } from "./Auth";
import Dashboard from "./Dashboard";
import "./style.css";

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hasSession);
  const [problem, setProblem] = useState("");
  async function loadUser() {
    setUser(await api("me/"));
  }
  useEffect(() => {
    const reset = () => setUser(null);
    window.addEventListener("signed-out", reset);
    if (hasSession())
      loadUser()
        .catch((e) => setProblem(e.message))
        .finally(() => setLoading(false));
    return () => window.removeEventListener("signed-out", reset);
  }, []);
  if (loading) return <p>Opening StudyDesk…</p>;
  if (!user)
    return (
      <>
        {problem && <p role="alert">{problem}</p>}
        <Routes>
          <Route
            path="/login"
            element={<Auth key="login" onLogin={loadUser} />}
          />
          <Route
            path="/register"
            element={<Auth key="register" register onLogin={loadUser} />}
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </>
    );
  return (
    <>
      <header>
        <Brand />
        <nav>
          <NavLink to="/dashboard">My tasks</NavLink>
          {user.is_staff && <NavLink to="/admin">Admin</NavLink>}
          <button
            className="icon"
            onClick={() => {
              setProblem("");
              logout().catch(() =>
                setProblem(
                  "Signed out locally. Server logout could not be confirmed.",
                ),
              );
            }}
          >
            <LogOut /> Sign out
          </button>
        </nav>
      </header>
      <Routes>
        <Route
          path="/dashboard"
          element={<Dashboard key="tasks" user={user} />}
        />
        {user.is_staff && (
          <Route
            path="/admin"
            element={<Dashboard key="members" admin user={user} />}
          />
        )}
        <Route
          path="*"
          element={
            <Navigate to={user.is_staff ? "/admin" : "/dashboard"} replace />
          }
        />
      </Routes>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
