type StoredUser = {
  id?: string;
  email?: string;
  name?: string;
  role?: "ADMIN" | "USER";
  mustChangePassword?: boolean;
};

export function getStoredToken(): string | null {
  return localStorage.getItem("token");
}

export function getStoredUser(): StoredUser | null {
  const raw = localStorage.getItem("user");
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: unknown) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}
