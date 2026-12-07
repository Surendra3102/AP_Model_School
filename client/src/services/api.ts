
const backendUrl = import.meta.env.VITE_BACKEND_URL;

export const API_URL = backendUrl
  ? `${backendUrl}/api`
  : import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export class ApiRequestError extends Error {
  readonly rowErrors: { row: number; message: string }[];

  constructor(message: string, rowErrors: { row: number; message: string }[] = []) {
    super(message);
    this.rowErrors = rowErrors;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {

  const token = sessionStorage.getItem("token");

  const headers = new Headers(options.headers);

  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...options,
      headers
    }
  );

  if (response.status === 401) {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    window.location.replace("/login");

    throw new Error("Session expired. Please log in again.");
  }

  if (response.status === 403) {
    throw new Error("You do not have permission.");
  }

  const data = await response.json();

  if (!response.ok || data.success === false) {
    throw new ApiRequestError(
      data.message || "Something went wrong.",
      Array.isArray(data.errors) ? data.errors.filter((item: unknown) =>
        item && typeof item === "object" && "row" in item && typeof item.row === "number" &&
        "message" in item && typeof item.message === "string") : []
    );
  }

  return data as T;
}
