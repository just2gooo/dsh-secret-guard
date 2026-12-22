import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { AsyncEntry } from '@napi-rs/keyring'
import type { ActivityBackend, MetadataBackend, SecretActivity, SecretBackend, SecretRecord } from './secret-vault.ts'

const KEYRING_SERVICE = 'dsh-secret-guard'

export class FileMetadataBackend implements MetadataBackend {
  readonly #path: string
  #queue: Promise<void> = Promise.resolve()

  constructor(path: string) {
    this.#path = path
  }

  async read(): Promise<SecretRecord[]> {
    await this.#queue
    try {
      const value: unknown = JSON.parse(await readFile(this.#path, 'utf8'))
      if (!Array.isArray(value)) throw new Error('Secret metadata must be an array')
      return value as SecretRecord[]
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
  }

  async write(records: SecretRecord[]): Promise<void> {
    const operation = this.#queue.then(async () => {
      await mkdir(dirname(this.#path), { recursive: true, mode: 0o700 })
      const temporary = `${this.#path}.${process.pid}.${Date.now()}.tmp`
      await writeFile(temporary, `${JSON.stringify(records, null, 2)}\n`, { mode: 0o600 })
      await rename(temporary, this.#path)
    })
    this.#queue = operation.catch(() => {})
    return operation
  }
}

export class FileActivityBackend implements ActivityBackend {
  readonly #path: string
  #queue: Promise<void> = Promise.resolve()

  constructor(path: string) {
    this.#path = path
  }

  async read(): Promise<SecretActivity[]> {
    await this.#queue
    return await this.#read()
  }

  async #read(): Promise<SecretActivity[]> {
    try {
      const value: unknown = JSON.parse(await readFile(this.#path, 'utf8'))
      if (!Array.isArray(value)) throw new Error('Secret activity must be an array')
      return value as SecretActivity[]
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw error
    }
  }

  async append(activity: SecretActivity): Promise<void> {
    const operation = this.#queue.then(async () => {
      const current = await this.#read()
      const next = [...current, activity].slice(-200)
      await mkdir(dirname(this.#path), { recursive: true, mode: 0o700 })
      const temporary = `${this.#path}.${process.pid}.${Date.now()}.tmp`
      await writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 })
      await rename(temporary, this.#path)
    })
    this.#queue = operation.catch(() => {})
    return operation
  }
}

export class KeyringSecretBackend implements SecretBackend {
  async get(id: string): Promise<string | null> {
    return await new AsyncEntry(KEYRING_SERVICE, id).getPassword()
  }

  async set(id: string, value: string): Promise<void> {
    await new AsyncEntry(KEYRING_SERVICE, id).setPassword(value)
  }

  async delete(id: string): Promise<void> {
    await new AsyncEntry(KEYRING_SERVICE, id).deletePassword()
  }
}
