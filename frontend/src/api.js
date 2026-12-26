// The refresh token survives a page reload in this tab.
let access = null;
let pending = null;
export const hasSession = () => Boolean(sessionStorage.getItem("refresh"));

export async function request(path, method = "GET", body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch("/api/" + path, {
    method,
    headers,
    body: JSON.stringify(body),
  });
  if (response.status === 204) return null;
  const data = await response
    .json()
    .catch(() => ({ detail: "Check the Django server." }));
  if (!response.ok) {
    const message = data.detail || Object.values(data).flat().join(" ");
    throw Object.assign(new Error(message), { status: response.status });
  }
  return data;
}

export async function login(credentials) {
  const pair = await request("login/", "POST", credentials);
  access = pair.access;
  sessionStorage.setItem("refresh", pair.refresh);
}

export function clear() {
  access = null;
  sessionStorage.removeItem("refresh");
  window.dispatchEvent(new Event("signed-out"));
}

export async function logout() {
  const refresh = sessionStorage.getItem("refresh");
  clear();
  await request("logout/", "POST", { refresh });
}

async function renew() {
  const refresh = sessionStorage.getItem("refresh");
  try {
    const data = await request("refresh/", "POST", { refresh });
    if (refresh !== sessionStorage.getItem("refresh"))
      throw new Error("Session changed");
    access = data.access;
  } catch (error) {
    if (error.status === 401 || error.status === 400) clear();
    throw error;
  }
}

export async function api(path, method = "GET", body) {
  // Share one refresh request if multiple components need a token.
  const refreshOnce = () =>
    (pending ??= renew().finally(() => {
      pending = null;
    }));
  if (!access) await refreshOnce();
  try {
    return await request(path, method, body, access);
  } catch (error) {
    if (error.status !== 401) throw error;
    await refreshOnce();
    try {
      return await request(path, method, body, access);
    } catch (retry) {
      if (retry.status === 401) clear();
      throw retry;
    }
  }
}
