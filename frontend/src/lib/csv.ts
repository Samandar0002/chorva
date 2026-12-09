export interface Column<T> {
  key: string
  label: string
  value: (row: T) => string | number | undefined | null
}

function esc(v: unknown): string {
  if (v === undefined || v === null) return ''
  const s = String(v)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCSV<T>(rows: T[], cols: Column<T>[]): string {
  const head = cols.map((c) => esc(c.label)).join(';')
  const body = rows.map((r) => cols.map((c) => esc(c.value(r))).join(';')).join('\r\n')
  return '﻿' + head + '\r\n' + body
}

export function download(filename: string, content: string | Blob, type = 'text/csv;charset=utf-8') {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function downloadCSV<T>(name: string, rows: T[], cols: Column<T>[]) {
  download(`${name}.csv`, toCSV(rows, cols))
}
