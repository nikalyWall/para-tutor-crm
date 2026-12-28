export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function post<T = any>(
  action: string,
  fields: Record<string, unknown> = {},
  as: "owner" | "family" = "owner",
): Promise<T> {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action, as }),
    cache: "no-store",
  }).catch(() => {
    throw new ApiError("Нет связи с сервером. Проверьте подключение.", 0);
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data)
    throw new ApiError(
      data?.error || "Действие не выполнено. Попробуйте ещё раз.",
      r.status,
    );
  return data as T;
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Не удалось выполнить действие";
export async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}
