export async function api<T = unknown>(route: string, body?: unknown): Promise<T> {
  const response = await fetch(
    '/api/admin/' + route,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {},
  )
  const json = await response.json()
  if (response.status === 401) document.dispatchEvent(new Event('session-expired'))
  if (!response.ok) throw Error(json.message || 'Chưa thực hiện được. Vui lòng thử lại.')
  return json
}
