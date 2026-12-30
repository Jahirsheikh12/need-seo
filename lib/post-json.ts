/** Sends JSON to one of our routes. Throws an error whose message can be shown as is. */
export async function sendJson<T>(path: string, body?: unknown, method = "POST"): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error("We couldn't reach the server. Check your connection and try again.");
  }
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "That didn't work. Try again.");
  return payload;
}
