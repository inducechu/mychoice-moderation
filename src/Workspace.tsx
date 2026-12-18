import { useState, useCallback, useEffect, type ReactNode } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleCheck, CircleX, ClipboardCheck,
  Inbox, LoaderCircle, LogOut, MessageCircleQuestion, MessagesSquare, RefreshCw, TriangleAlert } from 'lucide-react'
import { ApiError, api, message, type Session, type Detail, type Page, type Decision, type Category, type Status, type Kind } from './api'
import { Review, date } from './Review'

const statuses = [
  ['PENDING', 'На проверке', Inbox],
  ['APPROVED', 'Одобренные', CircleCheck],
  ['REJECTED', 'Отклонённые', CircleX],
] as const
const filters = [['', 'Все'], ['QUESTION', 'Вопросы'], ['ANSWER', 'Ответы']] as const

function Type({ item }: { item: Detail }) {
  if (item.taskKind === 'CATEGORY_RESELECT') return <span className="kind question"><RefreshCw/>Смена категории</span>
  return item.contentType === 'QUESTION'
    ? <span className="kind question"><MessageCircleQuestion/>Вопрос</span>
    : <span className="kind answer"><MessagesSquare/>Ответ</span>
}

type Props = { session: Session; logout: (reason?: string) => void; brand: ReactNode }
type Results = { page: Page; items: Detail[] }

export function Workspace({ session, logout, brand }: Props) {
  const { token, email, role } = session
  const [status, setStatus] = useState<Status>('PENDING')
  const [type, setType] = useState<Kind | ''>('')
  const [page, setPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [results, setResults] = useState<Results>()
  const [selected, select] = useState('')
  const [showDetail, openDetail] = useState(false)
  const [categories, setCategories] = useState<Category[] | null>()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [decisionError, setDecisionError] = useState('')
  const [toast, notify] = useState('')
  const active = results?.items.find(i => i.id === selected) || results?.items[0]
  const loading = !results && !error

  const expired = useCallback((e: unknown) => {
    if (!(e instanceof ApiError) || ![401, 403].includes(e.status)) return false
    logout(e.message)
    return true
  }, [logout])

  function refresh(reset = false) {
    if (reset) {
      setPage(0)
      select('')
    }
    openDetail(false)
    setResults(undefined)
    setCategories(undefined)
    setError('')
    setDecisionError('')
    setRevision(n => n + 1)
  }

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const data = await api.list(token, status, type, page, signal)
        if (page > 0 && page >= data.totalPages) {
          if (!signal.aborted) setPage(Math.max(0, data.totalPages - 1))
          return
        }
        const items = await Promise.all(data.content.map(row => api.detail(token, row.id, signal)))
        if (!signal.aborted) setResults({ page: data, items })
      } catch (e) {
        if (!signal.aborted && !expired(e)) setError(message(e))
      }
    }
    const timer = setTimeout(load, 120)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [status, type, page, revision, token, expired])

  const needsCategories = results?.items.some(i => i.contentType === 'QUESTION')
  useEffect(() => {
    if (!needsCategories) return
    const controller = new AbortController()
    const signal = controller.signal
    api.categories(token, signal).then(list => {
      if (!signal.aborted) setCategories(list)
    }).catch(e => {
      if (!signal.aborted && !expired(e)) setCategories(null)
    })
    return () => controller.abort()
  }, [needsCategories, token, revision, expired])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => notify(''), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  async function save(decision: Decision) {
    if (saving || active?.status !== 'PENDING') return
    notify('')
    setSaving(true)
    setDecisionError('')
    try {
      const updated = await api.decide(token, active.id, decision)
      notify(updated.taskKind === 'CATEGORY_RESELECT' ? 'Категория обновлена' :
        (updated.contentType === 'ANSWER' ? 'Ответ' : 'Вопрос') + (updated.status === 'APPROVED' ? ' одобрен' : ' отклонён'))
      refresh()
    } catch (e) {
      if (expired(e)) return
      if (e instanceof ApiError && [404, 409].includes(e.status)) {
        notify(message(e))
        refresh()
      } else {
        setDecisionError(message(e))
      }
    } finally {
      setSaving(false)
    }
  }

  function go(number: number) {
    setPage(number)
    select('')
    refresh()
    window.scrollTo(0, 0)
  }

  return <>
    <header>
      <div className="wrap bar">
        {brand}<span className="division">Модерация</span>
        <div className="profile">
          <span className="avatar">{email[0].toUpperCase()}</span>
          <div className="account">
            <strong>{role === 'ADMIN' ? 'Администратор' : 'Модератор'}</strong>
            <span title={email}>{email}</span>
          </div>
          <button className="icon" title="Выйти" aria-label="Выйти" disabled={saving} onClick={() => logout()}><LogOut/></button>
        </div>
      </div>
    </header>
    <main className={'wrap desk' + (showDetail ? ' reading' : '')}>
      <div className="title">
        <h1>Заявки</h1>
        <button className="outline" disabled={saving || loading} onClick={() => refresh()}>
          <RefreshCw className={loading ? 'spin' : ''}/>Обновить
        </button>
      </div>
      <nav aria-label="Статус">
        {statuses.map(([s, label, Icon]) =>
          <button key={s} disabled={saving} aria-pressed={status === s}
            onClick={() => { if (status !== s) { setStatus(s); refresh(true) } }}>
            <Icon/>{label}
          </button>)}
      </nav>
      <div className="columns">
        <section className="card queue" aria-label="Очередь">
          <div className="filters" role="group" aria-label="Тип заявки">
            {filters.map(([t, name]) =>
              <button key={t} aria-pressed={type === t} disabled={saving}
                onClick={() => { if (type !== t) { setType(t); refresh(true) } }}>{name}</button>)}
          </div>
          {results?.items.map(item => <button key={item.id} className="row"
            disabled={saving} aria-current={active?.id === item.id}
            onClick={() => {
              notify('')
              if (item.id !== selected) setDecisionError('')
              select(item.id)
              openDetail(true)
              if (matchMedia('(max-width: 760px)').matches) window.scrollTo(0, 0)
            }}>
            <div className="meta"><Type item={item}/><time dateTime={item.createdAt}>{date(item.createdAt)}</time></div>
            <span dir="auto" className="preview">{item.text}</span>
          </button>)}
          {!active && <div className="compact-state">
            {loading ? 'Загрузка…' : error ? 'Не удалось загрузить очередь' : 'Нет заявок'}
          </div>}
          {results && active && <div className="pagination">
            <span>{page * results.page.size + 1}–{page * results.page.size + results.items.length} из {results.page.totalElements}</span>
            {results.page.totalPages > 2 && <button className="icon" aria-label="Первая страница" disabled={saving || page === 0} onClick={() => go(0)}><ChevronsLeft/></button>}
            <button className="icon" aria-label="Предыдущая страница" disabled={saving || page === 0} onClick={() => go(page - 1)}><ChevronLeft/></button>
            <button className="icon" aria-label="Следующая страница" disabled={saving || page + 1 >= results.page.totalPages} onClick={() => go(page + 1)}><ChevronRight/></button>
            {results.page.totalPages > 2 && <button className="icon" aria-label="Последняя страница" disabled={saving || page + 1 >= results.page.totalPages} onClick={() => go(results.page.totalPages - 1)}><ChevronsRight/></button>}
          </div>}
        </section>

        <div className="right">
          {active ? <>
            <button className="back" disabled={saving} onClick={() => { openDetail(false); window.scrollTo(0, 0) }}><ArrowLeft/>К списку</button>
            <article key={active.id} className="card detail">
              <div className="meta"><Type item={active}/><time dateTime={active.createdAt}>{date(active.createdAt)}</time></div>
              <Review item={active} categories={categories} retry={() => refresh()} save={save} saving={saving} error={decisionError}/>
            </article>
          </> : <div className="card state" role="status">
            {loading ? <LoaderCircle className="spin"/> : error ? <>
              <TriangleAlert/><h2>Очередь недоступна</h2><p>{error}</p>
              <button className="outline" onClick={() => refresh()}>Повторить</button>
            </> : <>
              <ClipboardCheck/>
              <h2>{status === 'PENDING' && !type ? 'Все заявки проверены' : 'Заявок пока нет'}</h2>
              <p>{type ? 'Попробуйте выбрать другой тип заявки.' : status === 'PENDING' ?
                'Обновите список, чтобы увидеть новые вопросы и ответы.' : 'Здесь появятся заявки с этим решением.'}</p>
            </>}
          </div>}
        </div>
      </div>
    </main>
    {toast && <div className="toast" role="status">{toast}</div>}
  </>
}
