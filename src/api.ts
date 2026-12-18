export const reasons = {
  SPAM: 'Спам',
  OFFENSIVE_CONTENT: 'Оскорбления',
  PERSONAL_DATA: 'Персональные данные',
  INAPPROPRIATE_CONTENT: 'Недопустимый контент',
  OFF_TOPIC: 'Не по теме',
  OTHER: 'Другое',
}

export type Reason = keyof typeof reasons
export type Status = 'PENDING' | 'APPROVED' | 'REJECTED'
export type Kind = 'QUESTION' | 'ANSWER'
export type Session = { email: string; token: string; role: 'ADMIN' | 'MODERATOR'; expires: number }
export type Category = { id: number; name: string; code: string }
export type Summary = {
  id: string
  contentType: Kind
  taskKind: 'REVIEW' | 'CATEGORY_RESELECT'
  status: Status
  createdAt: string
}
export type Detail = Summary & {
  text: string
  context?: string | null
  categoryId?: number | null
  rejection?: { reasonCode: Reason; comment?: string | null } | null
  decidedAt?: string | null
}
export type Page = { content: Summary[]; page: number; size: number; totalPages: number; totalElements: number }
export type Decision =
  | { decision: 'APPROVED'; categoryId?: number }
  | { decision: 'REJECTED'; reasonCode: Reason; comment?: string }

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export function message(error: unknown) {
  return error instanceof ApiError ? error.message : 'Не удалось связаться с сервером. Попробуйте ещё раз.'
}

async function request<T>(path: string, token?: string, data?: object, signal?: AbortSignal): Promise<T> {
  const res = await fetch('/api/' + path, {
    method: data ? 'POST' : 'GET',
    headers: {
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(data && { 'Content-Type': 'application/json' }),
    },
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
    signal,
  })
  const json = await res.json().catch(() => null)
  if (res.ok && json) return json
  const errors: Record<number, string> = {
    400: 'Проверьте заполненные поля.',
    401: token ? 'Сессия истекла. Войдите снова.' : 'Неверная почта или пароль.',
    403: 'Доступ только для модераторов и администраторов.',
    404: token ? 'Заявка не найдена.' : 'Неверная почта или пароль.',
    409: 'По этой заявке уже принято решение.',
    429: 'Слишком много запросов. Подождите несколько секунд.',
  }
  throw new ApiError(res.status, json?.errorCode === 'INVALID_DECISION'
    ? 'Проверьте категорию или причину отклонения.'
    : errors[res.status] || 'Сервис недоступен. Проверьте подключение и адрес Gateway.')
}

export async function login(email: string, password: string): Promise<Session> {
  const { token } = await request<{ token: string }>('auth/login', undefined, { email, password })
  const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  const { role, exp } = JSON.parse(atob(encoded))
  if (role !== 'ADMIN' && role !== 'MODERATOR') throw new ApiError(403, 'Нужен аккаунт модератора или администратора.')
  if (!Number.isFinite(exp) || exp * 1000 <= Date.now()) throw new ApiError(401, 'Срок действия сессии истёк.')
  return { email, token, role, expires: exp * 1000 }
}

const base = 'moderation/v1/requests'
export const api = {
  list(token: string, status: Status, type: Kind | '', page: number, signal: AbortSignal) {
    const params = new URLSearchParams({ status, page: String(page), size: '5' })
    if (type) params.set('contentType', type)
    return request<Page>(base + '?' + params, token, undefined, signal)
  },
  detail: (token: string, id: string, signal: AbortSignal) =>
    request<Detail>(base + '/' + id, token, undefined, signal),
  categories: (token: string, signal: AbortSignal) =>
    request<Category[]>('questions/v1/categories', token, undefined, signal),
  decide: (token: string, id: string, decision: Decision) =>
    request<Detail>(base + '/' + id + '/decision', token, decision),
}
