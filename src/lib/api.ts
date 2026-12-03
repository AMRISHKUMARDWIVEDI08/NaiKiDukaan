/** Fetch helper for the booking API. Cookies (the sign-in session) travel automatically. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public data: Record<string, unknown> = {},
  ) {
    super(message)
  }
}

export async function api<T>(path: string, init: { method?: 'GET' | 'POST' | 'PUT'; body?: unknown } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method: init.method ?? 'GET',
      headers: init.method === 'POST' || init.method === 'PUT' ? { 'content-type': 'application/json' } : undefined,
      body: init.method === 'POST' || init.method === 'PUT' ? JSON.stringify(init.body ?? {}) : undefined,
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the booking service. Check your connection and try again.')
  }
  const text = await res.text()
  let data: Record<string, unknown> = {}
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {}
  } catch {
    // non-JSON error page
  }
  // 202 means "accepted, not final yet" (e.g. a payment still being mined); callers read the body.
  if (!res.ok) {
    const msg = typeof data.error === 'string' ? data.error : `The booking service returned an error (${res.status}).`
    throw new ApiError(res.status, msg, data)
  }
  return data as T
}
