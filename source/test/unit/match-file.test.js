import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  matchFileAccept,
  matchFileName,
  nextFreeName,
  saveMatchFile,
} from '@/services/match-file.js'

const writeFile = vi.fn(async () => ({ uri: 'file:///storage/Documents/Garimpo/b.gmatch' }))
const readdir = vi.fn(async () => ({ files: [] }))
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile, readdir },
  Directory: { Documents: 'DOCUMENTS' },
  Encoding: { UTF8: 'utf8' },
}))

function onAndroid() {
  vi.stubGlobal('Capacitor', { isNativePlatform: () => true })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('matchFileName', () => {
  it('carries the date', () => {
    expect(matchFileName(new Date('2026-11-30T10:00:00Z'))).toBe('garimpo-matchs-2026-11-30.gmatch')
  })
})

describe('saveMatchFile', () => {
  it('downloads through a link in the browser and desktop', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()

    expect(await saveMatchFile('{}', 'b.json')).toEqual({})
    expect(click).toHaveBeenCalledTimes(1)
    expect(writeFile).not.toHaveBeenCalled()
  })

  it('saves straight to Documents/Garimpo on Android, without a share sheet', async () => {
    onAndroid()
    const result = await saveMatchFile('{"a":1}', 'b.gmatch')

    expect(writeFile).toHaveBeenCalledWith({
      path: 'Garimpo/b.gmatch',
      data: '{"a":1}',
      directory: 'DOCUMENTS',
      encoding: 'utf8',
      recursive: true,
    })
    expect(result).toEqual({ savedTo: 'Documentos/Garimpo/b.gmatch' })
  })
})

describe('never overwriting an export', () => {
  it('numbers a repeated name like (1), (2)... and fills the first free number', () => {
    expect(nextFreeName('m.gmatch', [])).toBe('m.gmatch')
    expect(nextFreeName('m.gmatch', ['m.gmatch'])).toBe('m (1).gmatch')
    expect(nextFreeName('m.gmatch', ['m.gmatch', 'm (1).gmatch', 'm (2).gmatch'])).toBe(
      'm (3).gmatch',
    )
    expect(nextFreeName('m.gmatch', ['m.gmatch', 'm (2).gmatch'])).toBe('m (1).gmatch')
  })

  it('saves the second export of the day as a new file on Android', async () => {
    onAndroid()
    readdir.mockResolvedValueOnce({
      files: [{ name: 'b.gmatch' }, { name: 'b (1).gmatch' }, { name: 'outro.json' }],
    })
    const result = await saveMatchFile('{}', 'b.gmatch')
    expect(writeFile).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'Garimpo/b (2).gmatch' }),
    )
    expect(result).toEqual({ savedTo: 'Documentos/Garimpo/b (2).gmatch' })
  })

  it('creates the folder on the first export', async () => {
    onAndroid()
    readdir.mockRejectedValueOnce(new Error('Folder does not exist.'))
    expect(await saveMatchFile('{}', 'b.gmatch')).toEqual({
      savedTo: 'Documentos/Garimpo/b.gmatch',
    })
  })
})

describe('matchFileAccept', () => {
  it('filters .gmatch (and old .json) in the browser but offers every file on Android', () => {
    expect(matchFileAccept()).toBe('.gmatch,.json')
    onAndroid()
    expect(matchFileAccept()).toBeUndefined()
  })
})
