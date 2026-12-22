import { useCallback, useEffect, useReducer, useRef } from 'react'
import { ApiError, toApiError } from '@/services/api'
import { exampleForPhoto, playgroundSetFor } from '@/services/fixtures'
import { analyzePair, compareCaptions, type ImageInput } from '@/services/inference'
import type { AnalysisOutcome, Facet, FacetChange } from '@/types/domain'
import { uid } from '@/utils/id'
import { readImageDimensions, validateImageFile } from '@/utils/image'

export const MIN_CAPTIONS = 2
export const MAX_CAPTIONS = 6

export interface PlaygroundUpload {
  file: File
  url: string
  name: string
  type: string
  size: number
  width: number
  height: number
}

export type CaptionResult =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; outcome: AnalysisOutcome; analyzedText: string }
  | { status: 'unavailable'; message: string; analyzedText: string }
  | { status: 'error'; message: string; analyzedText: string }

export interface PlaygroundCaption {
  id: string
  text: string
  changes: FacetChange[]
  result: CaptionResult
}

interface State {
  photoId: string | null
  upload: PlaygroundUpload | null
  captions: PlaygroundCaption[]
  referenceId: string
  analyzingAll: boolean
  uploadError: string | null
  batchError: string | null
}

type Action =
  | { type: 'photo'; photoId: string }
  | { type: 'upload'; upload: PlaygroundUpload }
  | { type: 'uploadError'; message: string | null }
  | { type: 'text'; id: string; text: string }
  | { type: 'change'; id: string; text: string; change: FacetChange }
  | { type: 'variant'; fromId: string; text: string; change: FacetChange }
  | { type: 'duplicate'; id: string }
  | { type: 'remove'; id: string }
  | { type: 'add' }
  | { type: 'reference'; id: string }
  | { type: 'result'; id: string; result: CaptionResult }
  | { type: 'analyzingAll'; value: boolean }
  | { type: 'batchError'; message: string | null }
  | { type: 'reset' }

const makeCaption = (text: string, changes: FacetChange[] = []): PlaygroundCaption => ({
  id: uid('cap'),
  text,
  changes,
  result: { status: 'idle' },
})

export function initialCaptions(photoId: string | null): PlaygroundCaption[] {
  const set = playgroundSetFor(photoId)
  if (set) {
    const list = [makeCaption(set.reference.text)]
    for (const key of set.initial) {
      const [facet, index] = key.split(':')
      const target = set.suggestions[facet as Facet]?.[Number(index)]
      const variant = set.variants.find((v) => v.change.facet === facet && v.change.to === target)
      if (variant) list.push(makeCaption(variant.text, [variant.change]))
    }
    return list
  }
  const example = exampleForPhoto(photoId)
  if (example) {
    const ordered = [...example.captions].sort((a, b) => Number(b.relation === 'original') - Number(a.relation === 'original'))
    return ordered.map((c) => makeCaption(c.text))
  }
  return [makeCaption(''), makeCaption('')]
}

function init(photoId: string): State {
  const captions = initialCaptions(photoId)
  return {
    photoId,
    upload: null,
    captions,
    referenceId: captions[0].id,
    analyzingAll: false,
    uploadError: null,
    batchError: null,
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'photo': {
      const next = init(action.photoId)
      return next
    }
    case 'upload': {
      const captions = state.captions.map((c) => ({ ...c, result: { status: 'idle' } as CaptionResult }))
      return { ...state, photoId: null, upload: action.upload, captions, uploadError: null, batchError: null }
    }
    case 'uploadError':
      return { ...state, uploadError: action.message }
    case 'text':
      return { ...state, captions: state.captions.map((c) => (c.id === action.id ? { ...c, text: action.text } : c)) }
    case 'change':
      return {
        ...state,
        captions: state.captions.map((c) =>
          c.id === action.id ? { ...c, text: action.text, changes: [...c.changes, action.change] } : c,
        ),
      }
    case 'variant': {
      if (state.captions.length >= MAX_CAPTIONS) return state
      const index = state.captions.findIndex((c) => c.id === action.fromId)
      const source = state.captions[index]
      if (!source) return state
      const created = makeCaption(action.text, [...source.changes, action.change])
      const captions = [...state.captions]
      captions.splice(index + 1, 0, created)
      return { ...state, captions }
    }
    case 'duplicate': {
      if (state.captions.length >= MAX_CAPTIONS) return state
      const index = state.captions.findIndex((c) => c.id === action.id)
      const source = state.captions[index]
      if (!source) return state
      const captions = [...state.captions]
      captions.splice(index + 1, 0, { ...makeCaption(source.text, source.changes), result: source.result })
      return { ...state, captions }
    }
    case 'remove': {
      if (state.captions.length <= MIN_CAPTIONS) return state
      const captions = state.captions.filter((c) => c.id !== action.id)
      return { ...state, captions, referenceId: state.referenceId === action.id ? captions[0].id : state.referenceId }
    }
    case 'add':
      if (state.captions.length >= MAX_CAPTIONS) return state
      return { ...state, captions: [...state.captions, makeCaption('')] }
    case 'reference':
      return { ...state, referenceId: action.id }
    case 'result':
      return { ...state, captions: state.captions.map((c) => (c.id === action.id ? { ...c, result: action.result } : c)) }
    case 'analyzingAll':
      return { ...state, analyzingAll: action.value }
    case 'batchError':
      return { ...state, batchError: action.message }
    case 'reset': {
      if (state.photoId) return { ...init(state.photoId) }
      const captions = [makeCaption(''), makeCaption('')]
      return { ...state, captions, referenceId: captions[0].id, batchError: null }
    }
  }
}

function failure(error: unknown, text: string): CaptionResult {
  const e = toApiError(error)
  if (e.kind === 'demo_unavailable') return { status: 'unavailable', message: e.message, analyzedText: text }
  return { status: 'error', message: e.message, analyzedText: text }
}

export function usePlayground(initialPhoto: string) {
  const [state, dispatch] = useReducer(reducer, initialPhoto, init)
  const stateRef = useRef(state)
  stateRef.current = state
  const controllers = useRef(new Map<string, AbortController>())

  const abortAll = useCallback(() => {
    controllers.current.forEach((c) => c.abort())
    controllers.current.clear()
  }, [])

  useEffect(
    () => () => {
      abortAll()
      if (stateRef.current.upload) URL.revokeObjectURL(stateRef.current.upload.url)
    },
    [abortAll],
  )

  const imageInput = (): ImageInput | null => {
    const s = stateRef.current
    if (s.upload) return { kind: 'upload', file: s.upload.file }
    if (s.photoId) return { kind: 'fixture', photoId: s.photoId }
    return null
  }

  const selectPhoto = useCallback(
    (photoId: string) => {
      abortAll()
      if (stateRef.current.upload) URL.revokeObjectURL(stateRef.current.upload.url)
      dispatch({ type: 'photo', photoId })
    },
    [abortAll],
  )

  const uploadFile = useCallback(
    async (file: File) => {
      const check = validateImageFile(file)
      if (!check.ok) {
        dispatch({ type: 'uploadError', message: check.reason })
        return
      }
      const url = URL.createObjectURL(file)
      try {
        const { width, height } = await readImageDimensions(url)
        abortAll()
        if (stateRef.current.upload) URL.revokeObjectURL(stateRef.current.upload.url)
        dispatch({
          type: 'upload',
          upload: { file, url, name: file.name || 'pasted-image', type: file.type, size: file.size, width, height },
        })
      } catch {
        URL.revokeObjectURL(url)
        dispatch({ type: 'uploadError', message: 'The image could not be decoded. It may be corrupted.' })
      }
    },
    [abortAll],
  )

  const analyzeOne = useCallback(async (id: string) => {
    const caption = stateRef.current.captions.find((c) => c.id === id)
    const image = imageInput()
    if (!caption || !image) return
    const text = caption.text.trim()
    if (!text) {
      dispatch({ type: 'result', id, result: { status: 'error', message: 'Write a caption first.', analyzedText: '' } })
      return
    }
    controllers.current.get(id)?.abort()
    const controller = new AbortController()
    controllers.current.set(id, controller)
    dispatch({ type: 'result', id, result: { status: 'loading' } })
    try {
      const outcome = await analyzePair({ image, caption: text, signal: controller.signal })
      dispatch({ type: 'result', id, result: { status: 'done', outcome, analyzedText: text } })
    } catch (error) {
      if (toApiError(error).kind === 'aborted') return
      dispatch({ type: 'result', id, result: failure(error, text) })
    } finally {
      if (controllers.current.get(id) === controller) controllers.current.delete(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const analyzeAll = useCallback(async () => {
    const image = imageInput()
    if (!image) return
    const targets = stateRef.current.captions.filter((c) => c.text.trim())
    stateRef.current.captions
      .filter((c) => !c.text.trim())
      .forEach((c) =>
        dispatch({ type: 'result', id: c.id, result: { status: 'error', message: 'Write a caption first.', analyzedText: '' } }),
      )
    if (targets.length === 0) return
    controllers.current.get('batch')?.abort()
    const controller = new AbortController()
    controllers.current.set('batch', controller)
    dispatch({ type: 'batchError', message: null })
    dispatch({ type: 'analyzingAll', value: true })
    targets.forEach((c) => dispatch({ type: 'result', id: c.id, result: { status: 'loading' } }))
    try {
      const results = await compareCaptions({ image, captions: targets.map((c) => c.text.trim()), signal: controller.signal })
      results.forEach((r, i) => {
        const id = targets[i].id
        dispatch({
          type: 'result',
          id,
          result: r.outcome
            ? { status: 'done', outcome: r.outcome, analyzedText: r.caption }
            : { status: 'unavailable', message: r.unavailable ?? 'Not available.', analyzedText: r.caption },
        })
      })
    } catch (error) {
      const e = toApiError(error)
      if (e.kind === 'aborted') {
        targets.forEach((c) => dispatch({ type: 'result', id: c.id, result: { status: 'idle' } }))
      } else {
        if (e.kind !== 'demo_unavailable') dispatch({ type: 'batchError', message: e.message })
        targets.forEach((c) => dispatch({ type: 'result', id: c.id, result: failure(e, c.text.trim()) }))
      }
    } finally {
      dispatch({ type: 'analyzingAll', value: false })
      if (controllers.current.get('batch') === controller) controllers.current.delete('batch')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const cancelAll = useCallback(() => controllers.current.get('batch')?.abort(), [])

  return {
    state,
    selectPhoto,
    uploadFile,
    setUploadError: (message: string | null) => dispatch({ type: 'uploadError', message }),
    setText: (id: string, text: string) => dispatch({ type: 'text', id, text }),
    applyChange: (id: string, text: string, change: FacetChange) => dispatch({ type: 'change', id, text, change }),
    createVariant: (fromId: string, text: string, change: FacetChange) => dispatch({ type: 'variant', fromId, text, change }),
    duplicate: (id: string) => dispatch({ type: 'duplicate', id }),
    remove: (id: string) => dispatch({ type: 'remove', id }),
    add: () => dispatch({ type: 'add' }),
    setReference: (id: string) => dispatch({ type: 'reference', id }),
    reset: () => {
      abortAll()
      dispatch({ type: 'reset' })
    },
    analyzeOne,
    analyzeAll,
    cancelAll,
  }
}

export { ApiError }
