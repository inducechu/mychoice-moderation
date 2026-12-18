import { useState, useEffect, useCallback, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, CircleAlert } from 'lucide-react'
import { login, message, type Session } from './api'
import { Workspace } from './Workspace'
import conversation from './conversation.svg'
import './styles.css'

export function Brand() {
  return <div className="brand"><img src="/mark.svg" alt="" width="34" height="34"/>MyChoice</div>
}

function SignIn({ enter, notice }: { enter: (session: Session) => void; notice: string }) {
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(notice)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const values = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const session = await login(String(values.get('email')).trim(), String(values.get('password')))
      enter(session)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }

  return <main className="signin">
    <div className="cover">
      <Brand />
      <img className="art" src={conversation} alt="" />
    </div>
    <div className="form-side">
      <form className="login" onSubmit={submit}>
        <h1>Кабинет модератора</h1>
        <p>Войдите с помощью аккаунта MyChoice</p>
        <label htmlFor="email">Электронная почта</label>
        <div className="field">
          <Mail size={20} />
          <input id="email" name="email" type="email" autoComplete="username" placeholder="name@example.com" required/>
        </div>
        <label htmlFor="password">Пароль</label>
        <div className="field">
          <LockKeyhole size={20}/>
          <input id="password" name="password" type={visible ? 'text' : 'password'}
            autoComplete="current-password" placeholder="Введите пароль" required/>
          <button type="button" className="icon" aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
            onClick={() => setVisible(!visible)}>{visible ? <EyeOff/> : <Eye/>}</button>
        </div>
        {error && <div className="error" role="alert"><CircleAlert/>{error}</div>}
        <button className="primary login-button" disabled={busy}>
          {busy ? <><LoaderCircle className="spin"/>Входим…</> : <>Войти<ArrowRight/></>}
        </button>
      </form>
    </div>
  </main>
}

const key = 'mychoice.moderation'
function restore(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (s?.token && s.email && ['MODERATOR', 'ADMIN'].includes(s.role) && s.expires > Date.now()) return s
    sessionStorage.removeItem(key)
  } catch {}
  return null
}

function App() {
  const [session, setSession] = useState(restore)
  const [notice, setNotice] = useState('')

  const logout = useCallback((reason = '') => {
    try { sessionStorage.removeItem(key) } catch {}
    setNotice(reason)
    setSession(null)
  }, [])

  useEffect(() => {
    if (!session) return
    const timeout = setTimeout(() => logout('Сессия истекла. Войдите снова.'), session.expires - Date.now())
    return () => clearTimeout(timeout)
  }, [session, logout])

  if (!session) return <SignIn notice={notice} enter={value => {
    try { sessionStorage.setItem(key, JSON.stringify(value)) } catch {}
    setSession(value)
  }}/>

  return <Workspace session={session} logout={logout} brand={<Brand/>}/>
}

createRoot(document.getElementById('root')!).render(<App/>)
