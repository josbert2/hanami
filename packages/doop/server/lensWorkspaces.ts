import { mkdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { env } from './env.ts'
import { getImage } from './previews.ts'
import type { Frame } from '../shared/types.ts'

/**
 * "Send" on a frame: hand it to a Claude session of Lens Workspaces running on
 * this machine (LENS_WORKSPACES_URL), new or existing, with what to do with
 * it. The session gets files it can open — the frame's HTML and a 2× PNG,
 * written under ~/.local/share/doop/envios — plus the canvas link, so it works
 * without the Doop MCP. Server to server: Workspaces only trusts local callers.
 */

export const INTENTS = {
  implement:
    'Impleméntalo en el código real de este proyecto, con sus componentes, tokens y estilos (nada de copiar el HTML suelto: tradúcelo al stack del proyecto). No se pierde nada de lo que la pantalla ya tiene. Al terminar dime qué archivos tocaste.',
  reference: 'Úsalo como referencia de diseño para lo que estamos haciendo en esta sesión.',
  context: 'Te lo paso como contexto; no cambies nada todavía.',
} as const
export type Intent = keyof typeof INTENTS

export function lensEnabled(): boolean {
  return !!env.LENS_WORKSPACES_URL
}

async function lens<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(env.LENS_WORKSPACES_URL!.replace(/\/$/, '') + '/api' + path, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw new Error('Lens Workspaces no responde. ¿Está abierto?')
  })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error ?? `Lens Workspaces respondió ${res.status}`)
  }
  return res.json() as Promise<T>
}

export interface LensWorkspace {
  id: string
  name: string
  color: string | null
  path: string
}

export async function listWorkspaces(): Promise<LensWorkspace[]> {
  const rows =
    await lens<{ id: string; name: string; color?: string; path?: string; displayPath?: string; scratch?: boolean }[]>(
      '/workspaces',
    )
  return rows.map((w) => ({ id: w.id, name: w.name, color: w.color ?? null, path: w.displayPath ?? w.path ?? '' }))
}

export async function listSessions(workspaceId: string) {
  const rows = await lens<{ sessionId: string; title?: string; lastModified?: number }[]>(
    `/workspaces/${encodeURIComponent(workspaceId)}/sessions`,
  )
  return rows.slice(0, 15).map((s) => ({ id: s.sessionId, title: s.title ?? '', at: s.lastModified ?? null }))
}

export async function sendFrame(input: {
  frame: Frame
  canvasName: string
  workspaceId: string
  sessionId: string | null
  intent: Intent
  note: string
}): Promise<{ url: string }> {
  const { frame } = input
  const dir = join(homedir(), '.local/share/doop/envios', `${frame.id}-${Date.now()}`)
  await mkdir(dir, { recursive: true })
  const html = join(dir, 'frame.html')
  await writeFile(html, frame.html)
  let png: string | null = join(dir, 'frame.png')
  try {
    const image = await getImage(frame, {
      ext: 'png',
      scale: 2,
      quality: 90,
      preview: false,
      ip: 'lens-workspaces',
      isAuthenticated: async () => true,
    })
    if (image.status !== 'ok') throw new Error('rate limited')
    await writeFile(png, image.buf)
  } catch {
    png = null
  }
  const link = `${env.BETTER_AUTH_URL.replace(/\/$/, '')}/c/${frame.canvasId}?frame=${frame.id}`
  const text = [
    `Te paso el frame «${frame.name}» (${frame.width}×${frame.height}) del lienzo «${input.canvasName}» de Doop.`,
    `- Diseño: ${html} (HTML autocontenido; ábrelo con Read)`,
    png ? `- Captura: ${png} (mírala con Read antes de empezar)` : '',
    `- En Doop: ${link}`,
    INTENTS[input.intent],
    input.note.trim(),
  ]
    .filter(Boolean)
    .join('\n')
  const run = await lens<{ sessionId?: string | null }>(
    `/workspaces/${encodeURIComponent(input.workspaceId)}/messages`,
    {
      method: 'POST',
      body: JSON.stringify({ text, sessionId: input.sessionId }),
    },
  )
  const sessionId = run.sessionId ?? input.sessionId
  const base = env.LENS_WORKSPACES_URL!.replace(/\/$/, '')
  return { url: sessionId ? `${base}/w/${input.workspaceId}/s/${sessionId}` : `${base}/w/${input.workspaceId}` }
}
