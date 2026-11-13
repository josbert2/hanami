import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync, realpathSync } from 'node:fs'
import { readdir, readFile, stat } from 'node:fs/promises'
import { join, relative, resolve, sep, dirname } from 'node:path'
import { env } from './env.ts'

/**
 * A repo on this machine's disk as an import source — same job as a GitHub
 * connection (server/github.ts), read straight from the folder. Only exists
 * when LOCAL_REPOS_ROOT is set, which only makes sense for a doop running on
 * your own computer: the server reads the files, so every path is resolved
 * (symlinks included) and must stay inside that root.
 */

const run = promisify(execFile)
const SKIP = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.svelte-kit',
  'vendor',
  'target',
  '.cache',
  'coverage',
  '.turbo',
])
const MAX_FILES = 20_000

/** Errors the folder picker can show translated: `code` maps to canvas.localErr_<code>. */
export class LocalRepoError extends Error {
  constructor(
    readonly code: 'off' | 'empty' | 'missing' | 'outside' | 'notFolder',
    message: string,
  ) {
    super(message)
  }
}

export function localReposEnabled(): boolean {
  return !!env.LOCAL_REPOS_ROOT
}

function root(): string {
  if (!env.LOCAL_REPOS_ROOT)
    throw new LocalRepoError('off', 'local repositories are off on this server (LOCAL_REPOS_ROOT)')
  return realpathSync(resolve(env.LOCAL_REPOS_ROOT))
}

function inside(base: string, p: string): boolean {
  return p === base || p.startsWith(base + sep)
}

/** A folder the person typed or picked → its real absolute path, or an error. */
export async function resolveFolder(input: string): Promise<string> {
  const base = root()
  const raw = input.trim().replace(/^~(?=$|\/)/, process.env.HOME ?? '~')
  if (!raw) throw new LocalRepoError('empty', 'write the folder of the repository')
  /* "/root/x" typed meaning the root's "root/x": an absolute path that does
     not exist is retried relative to the root */
  const candidates = [resolve(base, raw), ...(raw.startsWith('/') ? [resolve(base, '.' + raw)] : [])]
  const real = candidates
    .map((c) => {
      try {
        return realpathSync(c)
      } catch {
        return null
      }
    })
    .find((c) => c !== null)
  if (!real) throw new LocalRepoError('missing', 'that folder does not exist')
  if (!inside(base, real)) throw new LocalRepoError('outside', `the folder must be inside ${base}`)
  if (!(await stat(real)).isDirectory()) throw new LocalRepoError('notFolder', 'that path is not a folder')
  return real
}

/** Current git branch, or "local" for a plain folder. */
export async function localBranch(folder: string): Promise<string> {
  try {
    const { stdout } = await run('git', ['-C', folder, 'rev-parse', '--abbrev-ref', 'HEAD'])
    return stdout.trim() || 'local'
  } catch {
    return 'local'
  }
}

/** The repo's file paths, relative and with "/" — git's view when it is a
 *  repo (tracked + untracked, minus .gitignore), a filtered walk otherwise. */
export async function localTreePaths(folder: string): Promise<{ paths: string[]; truncated: boolean }> {
  try {
    const { stdout } = await run('git', ['-C', folder, 'ls-files', '-co', '--exclude-standard', '-z'], {
      maxBuffer: 64 * 1024 * 1024,
    })
    const paths = stdout.split('\0').filter(Boolean)
    return { paths: paths.slice(0, MAX_FILES), truncated: paths.length > MAX_FILES }
  } catch {
    /* not a git repo — walk it */
  }
  const paths: string[] = []
  async function walk(dir: string) {
    if (paths.length >= MAX_FILES) return
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (paths.length >= MAX_FILES) return
      if (e.name.startsWith('.') && e.name !== '.storybook') continue
      const p = join(dir, e.name)
      if (e.isDirectory()) {
        if (!SKIP.has(e.name)) await walk(p)
      } else if (e.isFile()) paths.push(relative(folder, p).split(sep).join('/'))
    }
  }
  await walk(folder)
  return { paths, truncated: paths.length >= MAX_FILES }
}

/** Raw bytes of a file in the repo; refuses anything that escapes it. */
export async function readLocalFile(folder: string, path: string, maxBytes: number): Promise<Buffer> {
  let real: string
  try {
    real = realpathSync(resolve(folder, path))
  } catch {
    throw new Error(`could not read ${path}`)
  }
  if (!inside(realpathSync(folder), real) || !inside(root(), real)) throw new Error(`could not read ${path}`)
  const info = await stat(real)
  if (!info.isFile()) throw new Error(`could not read ${path}`)
  if (info.size > maxBytes) throw new Error(`${path} exceeds the ${(maxBytes / 1_000_000).toFixed(1)} MB limit`)
  return readFile(real)
}

export interface LocalFolder {
  name: string
  path: string
  /** has a .git — most likely what the person wants to import */
  git: boolean
}

/** One level of the folder picker: the subfolders of `dir` (default: the root). */
export async function browse(
  dir?: string,
): Promise<{ root: string; dir: string; parent: string | null; folders: LocalFolder[] }> {
  const base = root()
  const here = dir ? await resolveFolder(dir) : base
  const entries = await readdir(here, { withFileTypes: true }).catch(() => [])
  const folders = entries
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !SKIP.has(e.name))
    .map((e) => ({ name: e.name, path: join(here, e.name), git: existsSync(join(here, e.name, '.git')) }))
    .sort((a, b) => Number(b.git) - Number(a.git) || a.name.localeCompare(b.name))
  return { root: base, dir: here, parent: here === base ? null : dirname(here), folders }
}
