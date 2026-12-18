import { useState } from 'react'
import { AlertCircle, Check, ChevronDown, CircleCheck, CircleX, LoaderCircle, X } from 'lucide-react'
import { reasons, type Reason, type Detail, type Decision, type Category } from './api'

export function date(iso: string) {
  const d = new Date(iso)
  const day = d.toDateString() === new Date().toDateString() ? 'Сегодня'
    : d.toLocaleDateString('ru', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
  return day + ', ' + d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })
}

type Props = {
  item: Detail
  categories?: Category[] | null
  retry: () => void
  save: (decision: Decision) => void
  saving: boolean
  error: string
}

export function Review({ item, categories, retry, save, saving, error }: Props) {
  const [category, selectCategory] = useState<number>()
  const [rejecting, setRejecting] = useState(false)
  const [reason, selectReason] = useState<Reason | ''>('')
  const [comment, setComment] = useState('')
  const length = Array.from(comment).length
  const question = item.contentType === 'QUESTION'
  const reselect = item.taskKind === 'CATEGORY_RESELECT'
  const pending = item.status === 'PENDING'
  const approved = item.status === 'APPROVED'
  const categoryName = categories?.find(c => c.id === item.categoryId)?.name
  const action = saving ? <LoaderCircle className="spin"/> : <Check/>

  return <>
    {item.context && <div className="context">
      <h3>Вопрос абитуриента</h3>
      <p dir="auto">{item.context}</p>
    </div>}
    <p className="body-text" dir="auto">{item.text}</p>
    {error && <div className="error" role="alert"><AlertCircle/>{error}</div>}

    {!pending ? <section className="outcome">
      <div className={approved ? 'approved' : 'rejected'}>
        {approved ? <><CircleCheck/>Одобрено</> : <><CircleX/>Отклонено</>}
        {item.decidedAt && <time dateTime={item.decidedAt}>{date(item.decidedAt)}</time>}
      </div>
      {item.categoryId && <p>Категория — {categoryName || '№ ' + item.categoryId}</p>}
      {item.rejection && <>
        <p>Причина — {reasons[item.rejection.reasonCode]}</p>
        {item.rejection.comment && <p className="comment">{item.rejection.comment}</p>}
      </>}
    </section> : rejecting ? <fieldset disabled={saving} className="reject">
      <label htmlFor="reason">Причина отклонения</label>
      <div className="select">
        <select id="reason" value={reason} onChange={event => selectReason(event.target.value as Reason)}>
          <option value="" disabled>Выберите причину</option>
          {Object.entries(reasons).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
        <ChevronDown/>
      </div>
      <label htmlFor="comment">Комментарий автору <span>Необязательно</span></label>
      <textarea id="comment" rows={3} value={comment} placeholder="Поясните своё решение"
        aria-invalid={length > 1000} aria-describedby="counter"
        onChange={e => setComment(e.target.value.replace(/\0/g, ''))}/>
      <div id="counter" className={length > 1000 ? 'limit' : ''}>{length} / 1000</div>
      <div className="actions">
        <button className="outline" onClick={() => setRejecting(false)}>Отмена</button>
        <button className="danger" disabled={!reason || length > 1000} onClick={() => {
          if (reason) save({ decision: 'REJECTED', reasonCode: reason, comment: comment.trim() || undefined })
        }}>
          {saving ? <LoaderCircle className="spin"/> : <X/>}Отклонить
        </button>
      </div>
    </fieldset> : <fieldset disabled={saving} className="approve">
      {question && <>
        <h3>{reselect ? 'Выберите новую категорию' : 'Категория вопроса'}</h3>
        {reselect && <p className="muted">Вопрос уже одобрен. Предыдущая категория недоступна.</p>}
        {categories === undefined ? <p className="muted" role="status">Загрузка категорий…</p> : categories?.length ? <div className="chips">
          {categories.map(c =>
            <button key={c.id} aria-pressed={category === c.id} onClick={() => selectCategory(c.id)}>
              {category === c.id && <Check size={15}/>}{c.name}
            </button>)}
        </div> : <div className="unavailable">
          {categories ? 'Нет активных категорий.' : 'Не удалось загрузить категории.'}
          <button onClick={retry}>Повторить</button>
        </div>}
      </>}
      <div className="actions">
        {!reselect && <button className="negative" onClick={() => setRejecting(true)}><X/>Отклонить</button>}
        <button className="primary" disabled={question && category === undefined}
          onClick={() => save(question ? { decision: 'APPROVED', categoryId: category } : { decision: 'APPROVED' })}>
          {action}{reselect ? 'Сохранить категорию' : 'Одобрить'}
        </button>
      </div>
    </fieldset>}
  </>
}
