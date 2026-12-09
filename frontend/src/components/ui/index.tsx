import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, X, Search, Download, Inbox } from 'lucide-react'
import { ICON3D, type Icon3DName } from '../../lib/photos'
import type { Tone } from '../../lib/calc'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ---------------------------------------------------------------------------
// 3D icon with graceful fallback
// ---------------------------------------------------------------------------

export function Icon3D({ name, size = 28, className = '', fallback }: { name: Icon3DName; size?: number; className?: string; fallback?: ReactNode }) {
  const [err, setErr] = useState(false)
  if (err) return <span className={cx('inline-grid place-items-center', className)} style={{ width: size, height: size }}>{fallback}</span>
  return (
    <img
      src={ICON3D[name]}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setErr(true)}
      className={cx('shrink-0 select-none object-contain drop-shadow-sm', className)}
      style={{ width: size, height: size }}
      draggable={false}
    />
  )
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean; icon?: ReactNode }) {
  const v: Record<Variant, string> = {
    primary: 'bg-primary text-primary-fg hover:bg-primary-strong shadow-sm',
    secondary: 'bg-surface text-ink border border-line-strong hover:border-primary hover:text-primary',
    ghost: 'text-muted hover:bg-surface-3 hover:text-ink',
    danger: 'bg-danger text-white hover:opacity-90',
    soft: 'bg-primary-soft text-primary hover:brightness-95',
  }
  const s = { sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg', md: 'h-10 px-4 text-sm gap-2 rounded-xl', lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl' }[size]
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cx('inline-flex shrink-0 items-center justify-center font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55', v[variant], s, className)}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : icon}
      {children}
    </button>
  )
}

export function IconButton({ label, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-primary hover:text-primary', className)}
    >
      {children}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Layout primitives
// ---------------------------------------------------------------------------

export function Card({ children, className, pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return <div className={cx('card', pad && 'p-4 sm:p-5', className)}>{children}</div>
}

export function SectionTitle({ title, sub, icon, action, className }: { title: ReactNode; sub?: ReactNode; icon?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('mb-3 flex items-start justify-between gap-3', className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {icon}
        <div className="min-w-0">
          <h2 className="truncate text-[15.5px] font-bold tracking-tight text-ink">{title}</h2>
          {sub && <p className="mt-0.5 text-[12.5px] text-muted">{sub}</p>}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  )
}

const TONE: Record<Tone, string> = {
  ok: 'bg-ok-soft text-ok',
  info: 'bg-info-soft text-info',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  muted: 'bg-surface-3 text-muted',
}

export function Badge({ tone = 'muted', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold', TONE[tone], className)}>{children}</span>
}

export function toneClass(t: Tone) {
  return TONE[t]
}

export function Stat({
  label,
  value,
  sub,
  icon,
  trend,
  tone,
  className,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  icon?: ReactNode
  trend?: { value: string; good: boolean } | null
  tone?: Tone
  className?: string
}) {
  return (
    <div className={cx('card flex min-w-0 flex-col gap-2 p-4', className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12.5px] font-medium text-muted">{label}</p>
        {icon}
      </div>
      <p className={cx('num truncate text-[22px] font-bold leading-none tracking-tight sm:text-[24px]', tone === 'danger' ? 'text-danger' : tone === 'ok' ? 'text-ok' : 'text-ink')}>{value}</p>
      <div className="flex min-h-[18px] flex-wrap items-center gap-1.5 text-[12px] text-muted">
        {trend && <span className={cx('rounded-md px-1.5 py-0.5 font-semibold', trend.good ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger')}>{trend.value}</span>}
        {sub}
      </div>
    </div>
  )
}

export function Empty({ title, text, action, icon }: { title: string; text?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      {icon ?? <Inbox size={28} className="text-faint" />}
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function Spinner({ label = 'Yuklanmoqda…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
      <Loader2 size={18} className="animate-spin" /> {label}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tabs / segmented control
// ---------------------------------------------------------------------------

export function Segmented<T extends string>({ value, onChange, options, className, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; count?: number }[]; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cx('scrollbar-none flex max-w-full gap-1 overflow-x-auto rounded-xl bg-surface-3 p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'flex shrink-0 items-center gap-1.5 rounded-lg font-semibold transition-all',
            size === 'sm' ? 'px-2.5 py-1 text-[12.5px]' : 'px-3.5 py-1.5 text-[13.5px]',
            value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
          {o.count !== undefined && <span className={cx('rounded-md px-1.5 text-[11px]', value === o.value ? 'bg-primary-soft text-primary' : 'bg-surface text-faint')}>{o.count}</span>}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Forms
// ---------------------------------------------------------------------------

export function Field({ label, hint, children, className, required }: { label: string; hint?: ReactNode; children: ReactNode; className?: string; required?: boolean }) {
  return (
    <label className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="text-[12.5px] font-semibold text-muted">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
      {hint && <span className="text-[11.5px] text-faint">{hint}</span>}
    </label>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx('input', props.className)} />
}

export function NumberInput({ value, onChange, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: number | '' | undefined; onChange: (v: number | '') => void }) {
  return (
    <input
      {...rest}
      type="number"
      inputMode="decimal"
      step="any"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
      className={cx('input num', rest.className)}
    />
  )
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx('input cursor-pointer appearance-auto pr-8', props.className)} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cx('input resize-y', props.className)} />
}

export function SearchBox({ value, onChange, placeholder = 'Qidirish…', className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <label className={cx('flex h-10 min-w-0 items-center gap-2 rounded-xl border border-line-strong bg-surface px-3 text-muted focus-within:border-primary', className)}>
      <Search size={16} className="shrink-0" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-full min-w-0 flex-1 bg-transparent text-[14.5px] text-ink outline-none placeholder:text-faint" />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Tozalash">
          <X size={15} />
        </button>
      )}
    </label>
  )
}

// ---------------------------------------------------------------------------
// Modal (bottom sheet on phones)
// ---------------------------------------------------------------------------

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className={cx('animate-rise flex max-h-[94dvh] w-full flex-col rounded-t-3xl border border-line bg-surface shadow-2xl sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-xl')}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h3 className="text-[16.5px] font-bold text-ink">{title}</h3>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-surface-3 hover:text-ink" aria-label="Yopish">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

// ---------------------------------------------------------------------------
// Confirm button (two-step, no browser dialogs)
// ---------------------------------------------------------------------------

export function ConfirmButton({ onConfirm, children, confirmText = 'Tasdiqlang', className, size = 'sm' }: { onConfirm: () => void; children: ReactNode; confirmText?: string; className?: string; size?: 'sm' | 'md' }) {
  const [armed, setArmed] = useState(false)
  const t = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(t.current), [])
  return (
    <Button
      type="button"
      size={size}
      variant={armed ? 'danger' : 'ghost'}
      className={cx(!armed && 'text-danger hover:bg-danger-soft hover:text-danger', className)}
      onClick={() => {
        if (armed) {
          setArmed(false)
          onConfirm()
        } else {
          setArmed(true)
          t.current = window.setTimeout(() => setArmed(false), 3500)
        }
      }}
    >
      {armed ? confirmText : children}
    </Button>
  )
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------

type ToastItem = { id: number; text: string; tone: Tone }
let pushToast: ((t: Omit<ToastItem, 'id'>) => void) | null = null

export function toast(text: string, tone: Tone = 'ok') {
  pushToast?.({ text, tone })
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([])
  useEffect(() => {
    let n = 0
    pushToast = (t) => {
      const id = ++n
      setItems((x) => [...x, { ...t, id }])
      setTimeout(() => setItems((x) => x.filter((y) => y.id !== id)), 3200)
    }
    return () => {
      pushToast = null
    }
  }, [])
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {items.map((t) => (
        <div key={t.id} className={cx('animate-rise pointer-events-auto rounded-2xl border border-line px-4 py-2.5 text-sm font-semibold shadow-lg', TONE[t.tone], 'bg-surface')}>
          <span className={cx('mr-2 inline-block h-2 w-2 rounded-full', t.tone === 'danger' ? 'bg-danger' : t.tone === 'warn' ? 'bg-warn' : 'bg-ok')} />
          <span className="text-ink">{t.text}</span>
        </div>
      ))}
    </div>,
    document.body,
  )
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------

export function ExportButton({ onClick, label = 'Yuklab olish' }: { onClick: () => void; label?: string }) {
  return (
    <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={onClick}>
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">CSV</span>
    </Button>
  )
}

export function Avatar({ name, photo, size = 40, className }: { name: string; photo?: string; size?: number; className?: string }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
  if (photo) return <img src={photo} alt={name} className={cx('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-full bg-primary-soft font-bold text-primary', className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials || '?'}
    </span>
  )
}

export function KV({ k, v }: { k: ReactNode; v: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-line py-2 text-sm last:border-0">
      <span className="text-muted">{k}</span>
      <span className="num text-right font-semibold text-ink">{v}</span>
    </div>
  )
}

export function ProgressBar({ value, tone = 'ok' }: { value: number; tone?: Tone }) {
  const color = { ok: 'bg-ok', info: 'bg-info', warn: 'bg-warn', danger: 'bg-danger', muted: 'bg-faint' }[tone]
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3">
      <div className={cx('h-full rounded-full transition-all', color)} style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </div>
  )
}

export function PageHeader({ title, sub, icon, actions }: { title: string; sub?: ReactNode; icon?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {icon}
        <div className="min-w-0">
          <h1 className="truncate text-[22px] font-extrabold tracking-tight text-ink sm:text-[26px]">{title}</h1>
          {sub && <p className="mt-0.5 text-[13.5px] text-muted">{sub}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function MiniStat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'warn' | 'danger' | 'ok' }) {
  return (
    <div className="min-w-0 rounded-2xl bg-surface-2 px-3.5 py-2.5">
      <p className="truncate text-[11.5px] font-medium text-muted">{label}</p>
      <p className={cx('num mt-0.5 truncate text-[15.5px] font-bold', tone === 'warn' ? 'text-warn' : tone === 'danger' ? 'text-danger' : tone === 'ok' ? 'text-ok' : 'text-ink')}>{value}</p>
    </div>
  )
}
