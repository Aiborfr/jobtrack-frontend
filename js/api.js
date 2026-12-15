// Small wrapper around fetch. fetch does NOT fail on 4xx/5xx, so we check response.ok ourselves
// and turn every status code into an error the page can show.

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function token() {
  return localStorage.getItem("jobtrack_token");
}

function detailToText(detail) {
  if (!detail) return null;
  if (typeof detail === "string") return detail;
  // FastAPI 422: a list of {loc, msg}
  if (Array.isArray(detail)) {
    return detail.map((d) => `${d.loc?.slice(-1)[0] ?? "field"}: ${d.msg}`).join(" · ");
  }
  return JSON.stringify(detail);
}

export async function request(path, { method = "GET", body, form } = {}) {
  const headers = {};
  if (token()) headers.Authorization = `Bearer ${token()}`;

  let payload;
  if (form) {
    payload = new URLSearchParams(form);
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(window.JOBTRACK_API + path, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, "Cannot reach the API. Is the backend running?");
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const fallback = {
      400: "Bad request",
      401: "Please log in again",
      403: "You are not allowed to do this",
      404: "Not found",
      409: "This already exists",
      422: "Some fields are not valid",
      500: "Server error, try again later",
      503: "Service unavailable",
    }[response.status];
    throw new ApiError(response.status, detailToText(data?.detail) || fallback || "Request failed");
  }
  return data;
}

export const api = {
  register: (data) => request("/auth/register", { method: "POST", body: data }),
  login: (email, password) =>
    request("/auth/login", { method: "POST", form: { username: email, password } }),
  me: () => request("/users/me"),

  list: (params) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined)
    );
    return request(`/applications?${qs}`);
  },
  stats: () => request("/applications/stats"),
  create: (data) => request("/applications", { method: "POST", body: data }),
  update: (id, data) => request(`/applications/${id}`, { method: "PATCH", body: data }),
  remove: (id) => request(`/applications/${id}`, { method: "DELETE" }),
};
