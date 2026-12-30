export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      response.ok
        ? 'The server returned an invalid response. Start PreDine with "npm run dev".'
        : `Request failed (${response.status})`,
    );
  }

  const body: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof body === 'object'
      && body !== null
      && 'error' in body
      && typeof body.error === 'string'
        ? body.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}
