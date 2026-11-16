import { useEffect, useState } from 'react'
import type { Frame } from '../../shared/types'
import { api, errorMessage } from '../lib/api'
import { useStore } from '../lib/store'
import { t as translate, useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Modal, ModalActions, ModalEyebrow, ModalLede, ModalTitle } from './ui/modal'
import { Segmented, SegmentedItem } from './ui/segmented'
import { Textarea } from './ui/textarea'

/* "Send to a session" shows only when the server has Lens Workspaces
   (LENS_WORKSPACES_URL); asked once per page load */
let lensCheck: Promise<boolean> | null = null
export function useLensEnabled(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    lensCheck ??= api
      .lensWorkspaces()
      .then((r) => r.enabled)
      .catch(() => false)
    let live = true
    void lensCheck.then((v) => live && setOn(v))
    return () => {
      live = false
    }
  }, [])
  return on
}

/** Mounted once on the canvas page: the frame menu, the element menu and the
 *  Inspector all open the modal through the store. */
export function SendToLensHost() {
  const frame = useStore((s) => s.canvas?.frames.find((f) => f.id === s.sendToLensFrameId) ?? null)
  if (!frame) return null
  return <SendToLensModal frame={frame} onClose={() => useStore.getState().setSendToLens(null)} />
}

type Intent = 'implement' | 'reference' | 'context'
const LAST_WORKSPACE = 'doop-lens-workspace'
const NEW_SESSION = ''

/* "Send": the frame to a Claude session of Lens Workspaces on this machine —
   an existing one or a new one — with what to do with it. The server writes
   the frame's HTML and a PNG where the session can open them
   (server/lensWorkspaces.ts). */
export function SendToLensModal({ frame, onClose }: { frame: Frame; onClose: () => void }) {
  const t = useT()
  const [workspaces, setWorkspaces] = useState<
    { id: string; name: string; color: string | null; path: string }[] | null
  >(null)
  const [workspaceId, setWorkspaceId] = useState(() => localStorage.getItem(LAST_WORKSPACE) ?? '')
  const [sessions, setSessions] = useState<{ id: string; title: string }[] | null>(null)
  const [sessionId, setSessionId] = useState(NEW_SESSION)
  const [intent, setIntent] = useState<Intent>('implement')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .lensWorkspaces()
      .then((r) => {
        setWorkspaces(r.workspaces)
        setWorkspaceId((cur) => (r.workspaces.some((w) => w.id === cur) ? cur : (r.workspaces[0]?.id ?? '')))
      })
      .catch((e) => {
        setWorkspaces([])
        setError(errorMessage(e, translate('panels.lensFailed')))
      })
  }, [])

  useEffect(() => {
    if (!workspaceId) return
    let live = true
    api
      .lensSessions(workspaceId)
      .then((rows) => live && setSessions(rows))
      .catch(() => live && setSessions([]))
    return () => {
      live = false
    }
  }, [workspaceId])

  function pickWorkspace(id: string) {
    setWorkspaceId(id)
    setSessions(null)
    setSessionId(NEW_SESSION)
  }

  async function send() {
    if (!workspaceId || busy) return
    setBusy(true)
    setError(null)
    try {
      const { url } = await api.sendFrameToLens(frame.canvasId, frame.id, {
        workspaceId,
        sessionId: sessionId || null,
        intent,
        note,
      })
      localStorage.setItem(LAST_WORKSPACE, workspaceId)
      useStore.getState().pushNotice(t('panels.lensSent', { name: frame.name }))
      window.open(url, '_blank', 'noopener')
      onClose()
    } catch (e) {
      setError(errorMessage(e, t('panels.lensFailed')))
      setBusy(false)
    }
  }

  const rowCls =
    'flex w-full min-w-0 items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-[13px] hover:bg-ink/5 aria-checked:bg-accent/10 aria-checked:text-ink'

  return (
    <Modal size="sm" onClose={onClose}>
      <ModalTitle className="break-words">{t('panels.lensTitle', { name: frame.name })}</ModalTitle>
      <ModalLede>{t('panels.lensLede')}</ModalLede>

      <ModalEyebrow className="mt-5 block">{t('panels.lensWorkspace')}</ModalEyebrow>
      <div className="mt-1.5 flex max-h-[148px] flex-col overflow-y-auto" role="radiogroup">
        {workspaces === null && <p className="px-2.5 text-[12px] text-ink-faint">{t('panels.lensLoading')}</p>}
        {workspaces?.map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={w.id === workspaceId}
            className={rowCls}
            onClick={() => pickWorkspace(w.id)}
          >
            <span className="size-2 flex-none rounded-full" style={{ background: w.color ?? 'currentColor' }} />
            <b className="font-medium">{w.name}</b>
            <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink-faint">{w.path}</span>
          </button>
        ))}
      </div>

      {workspaceId && (
        <>
          <ModalEyebrow className="mt-4 block">{t('panels.lensSession')}</ModalEyebrow>
          <div className="mt-1.5 flex max-h-[148px] flex-col overflow-y-auto" role="radiogroup">
            <button
              type="button"
              role="radio"
              aria-checked={sessionId === NEW_SESSION}
              className={rowCls}
              onClick={() => setSessionId(NEW_SESSION)}
            >
              <b className="font-medium">{t('panels.lensNewSession')}</b>
            </button>
            {sessions?.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={s.id === sessionId}
                className={rowCls}
                onClick={() => setSessionId(s.id)}
              >
                <span className="min-w-0 flex-1 truncate">{s.title || s.id.slice(0, 8)}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <ModalEyebrow className="mt-4 block">{t('panels.lensIntent')}</ModalEyebrow>
      <Segmented className="mt-1.5" value={intent} onValueChange={(v) => v && setIntent(v as Intent)}>
        <SegmentedItem value="implement">{t('panels.lensImplement')}</SegmentedItem>
        <SegmentedItem value="reference">{t('panels.lensReference')}</SegmentedItem>
        <SegmentedItem value="context">{t('panels.lensContext')}</SegmentedItem>
      </Segmented>

      <Textarea
        className="mt-3 text-[13px]"
        rows={3}
        placeholder={t('panels.lensNotePlaceholder')}
        value={note}
        disabled={busy}
        onChange={(e) => setNote(e.target.value)}
      />

      {error && <p className={cn('mt-3 text-[12px] text-accent-ink')}>{error}</p>}
      <ModalActions>
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button variant="primary" onClick={() => void send()} disabled={busy || !workspaceId}>
          {busy ? t('panels.lensSending') : t('panels.lensSend')}
        </Button>
      </ModalActions>
    </Modal>
  )
}
