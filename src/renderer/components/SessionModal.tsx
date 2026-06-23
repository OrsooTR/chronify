import { useState } from 'react'
import { motion } from 'framer-motion'
import type { SessionDetail, Tag } from '@shared/types'
import { api } from '../lib/api'
import { useAsync } from '../lib/useAsync'
import { formatClock, formatDate, formatDuration } from '@shared/format'
import { AppIcon, Spinner, Button } from './ui'
import { useStore } from '../store/useStore'

const TAG_COLORS = ['#8b7bff', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#ef4444']

export function SessionModal({
  sessionId,
  onClose
}: {
  sessionId: number
  onClose: () => void
}): JSX.Element {
  const categories = useStore((s) => s.categories)
  const detail = useAsync<SessionDetail>(() => api.getSessionDetail(sessionId), [sessionId])
  const allTags = useAsync<Tag[]>(() => api.getTags(), [])
  const [note, setNote] = useState('')
  const [newTag, setNewTag] = useState('')

  const d = detail.data
  const attached = new Set((d?.tags ?? []).map((t) => t.id))

  async function setCategory(catId: number): Promise<void> {
    await api.setSessionCategory(sessionId, catId)
    detail.reload()
  }
  async function toggleTag(tag: Tag): Promise<void> {
    if (attached.has(tag.id)) await api.detachTag(sessionId, tag.id)
    else await api.attachTag(sessionId, tag.id)
    detail.reload()
  }
  async function addTag(): Promise<void> {
    const name = newTag.trim()
    if (!name) return
    const color = TAG_COLORS[allTags.data?.length ?? 0 % TAG_COLORS.length] ?? '#8b7bff'
    const tag = await api.createTag(name, color)
    await api.attachTag(sessionId, tag.id)
    setNewTag('')
    allTags.reload()
    detail.reload()
  }
  async function addNote(): Promise<void> {
    const body = note.trim()
    if (!body) return
    await api.addNote(sessionId, body)
    setNote('')
    detail.reload()
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-card"
        initial={{ scale: 0.96, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, y: 10 }}
        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
      >
        {!d ? (
          <Spinner />
        ) : (
          <>
            <div className="flex items-center gap-3">
              <AppIcon name={d.app.display_name} isGame={!!d.app.is_game} icon={d.app.icon} size={44} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-lg font-semibold">{d.app.display_name}</div>
                <div className="text-xs text-muted">
                  {formatDate(d.session.started_at)} · {formatClock(d.session.started_at)}–
                  {d.session.ended_at ? formatClock(d.session.ended_at) : 'in corso'} ·{' '}
                  {formatDuration(d.session.active_sec)} attivi
                </div>
              </div>
              <Button variant="ghost" onClick={onClose}>
                ✕
              </Button>
            </div>

            {d.session.title_sample && (
              <div className="mt-3 truncate rounded-lg bg-surface-2 px-3 py-2 text-xs text-muted">
                {d.session.title_sample}
              </div>
            )}

            <Section title="Categoria">
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((c) => c.key !== 'idle')
                  .map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setCategory(c.id)}
                      className="rounded-full px-3 py-1 text-xs font-medium transition"
                      style={{
                        background: d.category?.id === c.id ? c.color : 'var(--pt-surface-2)',
                        color: d.category?.id === c.id ? '#fff' : 'var(--pt-muted)'
                      }}
                    >
                      {c.label}
                    </button>
                  ))}
              </div>
            </Section>

            <Section title="Tag">
              <div className="flex flex-wrap items-center gap-2">
                {(allTags.data ?? []).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => toggleTag(t)}
                    className="rounded-full px-3 py-1 text-xs font-medium transition"
                    style={{
                      background: attached.has(t.id) ? t.color : 'var(--pt-surface-2)',
                      color: attached.has(t.id) ? '#fff' : 'var(--pt-muted)'
                    }}
                  >
                    #{t.name}
                  </button>
                ))}
                <input
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTag()}
                  placeholder="+ nuovo tag"
                  className="w-28 rounded-full border border-border bg-surface px-3 py-1 text-xs outline-none focus:border-accent"
                />
              </div>
            </Section>

            <Section title="Note">
              <div className="flex gap-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addNote()}
                  placeholder="Aggiungi una nota…"
                  className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
                />
                <Button variant="primary" onClick={addNote}>
                  Aggiungi
                </Button>
              </div>
              <div className="mt-3 space-y-2">
                {d.notes.map((n) => (
                  <div key={n.id} className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
                    <div>{n.body}</div>
                    <div className="mt-0.5 text-[10px] text-muted">{formatDate(n.created_at)}</div>
                  </div>
                ))}
                {d.notes.length === 0 && <div className="text-xs text-muted">Nessuna nota.</div>}
              </div>
            </Section>
          </>
        )}
      </motion.div>
    </motion.div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
  return (
    <div className="mt-5">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{title}</div>
      {children}
    </div>
  )
}
