import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtMoneyShort, fmtNum } from '../lib/format'

export const C = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)']

const axis = { stroke: 'var(--faint)', fontSize: 11, tickLine: false, axisLine: false }
const grid = <CartesianGrid strokeDasharray="3 4" stroke="var(--border)" vertical={false} />

function Tip({ active, payload, label, unit, money }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; unit?: string; money?: boolean }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[12.5px] shadow-lg">
      {label !== undefined && <p className="mb-1 font-semibold text-ink">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <b className="num text-ink">{money ? `${fmtNum(p.value)} so‘m` : `${fmtNum(p.value, 1)}${unit ? ` ${unit}` : ''}`}</b>
        </p>
      ))}
    </div>
  )
}

export function IncomeExpenseChart({ data, height = 260 }: { data: { label: string; income: number; expense: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }} barGap={2}>
        {grid}
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={6} />
        <YAxis {...axis} width={52} tickFormatter={(v) => fmtMoneyShort(v)} />
        <Tooltip content={<Tip money />} cursor={{ fill: 'var(--surface-3)', opacity: 0.6 }} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
        <Bar dataKey="income" name="Kirim" fill="var(--chart-1)" radius={[5, 5, 0, 0]} maxBarSize={28} />
        <Bar dataKey="expense" name="Chiqim" fill="var(--chart-2)" radius={[5, 5, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function AreaSeries({ data, dataKey, name, unit, color = 'var(--chart-3)', height = 220, money }: { data: Record<string, unknown>[]; dataKey: string; name: string; unit?: string; color?: string; height?: number; money?: boolean }) {
  const id = `g${dataKey}${Math.random().toString(36).slice(2, 6)}`
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.35} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        {grid}
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={8} />
        <YAxis {...axis} width={44} tickFormatter={(v) => (money ? fmtMoneyShort(v) : fmtNum(v))} domain={['auto', 'auto']} />
        <Tooltip content={<Tip unit={unit} money={money} />} />
        <Area type="monotone" dataKey={dataKey} name={name} stroke={color} strokeWidth={2.4} fill={`url(#${id})`} dot={false} activeDot={{ r: 4 }} connectNulls />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function MultiLine({ data, lines, unit, height = 240 }: { data: Record<string, unknown>[]; lines: { key: string; name: string; color?: string; dashed?: boolean }[]; unit?: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
        {grid}
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={8} />
        <YAxis {...axis} width={44} domain={['auto', 'auto']} tickFormatter={(v) => fmtNum(v)} />
        <Tooltip content={<Tip unit={unit} />} />
        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: 'var(--muted)' }} />
        {lines.map((l, i) => (
          <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color ?? C[i % C.length]} strokeWidth={2.2} dot={false} strokeDasharray={l.dashed ? '5 4' : undefined} connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

export function Donut({ data, height = 220, money = true }: { data: { name: string; value: number }[]; height?: number; money?: boolean }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-full max-w-[200px] shrink-0" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">
              {data.map((_, i) => (
                <Cell key={i} fill={C[i % C.length]} />
              ))}
            </Pie>
            <Tooltip content={<Tip money={money} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="num text-[17px] font-bold text-ink">{money ? fmtMoneyShort(total) : fmtNum(total)}</p>
            <p className="text-[11px] text-muted">jami</p>
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {data.slice(0, 7).map((d, i) => (
          <li key={d.name} className="flex items-center gap-2 text-[13px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: C[i % C.length] }} />
            <span className="min-w-0 flex-1 truncate text-muted">{d.name}</span>
            <span className="num font-semibold text-ink">{money ? fmtMoneyShort(d.value) : fmtNum(d.value)}</span>
            <span className="num w-10 text-right text-[11.5px] text-faint">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function MiniBars({ data, dataKey, color = 'var(--chart-4)', height = 200, unit }: { data: Record<string, unknown>[]; dataKey: string; color?: string; height?: number; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
        {grid}
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={6} />
        <YAxis {...axis} width={44} tickFormatter={(v) => fmtNum(v)} />
        <Tooltip content={<Tip unit={unit} />} cursor={{ fill: 'var(--surface-3)', opacity: 0.6 }} />
        <Bar dataKey={dataKey} name={unit === 'l' ? 'Sut' : 'Qiymat'} fill={color} radius={[5, 5, 0, 0]} maxBarSize={26} />
      </BarChart>
    </ResponsiveContainer>
  )
}
