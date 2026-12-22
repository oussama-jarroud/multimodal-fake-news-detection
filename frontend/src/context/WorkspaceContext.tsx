import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react'
import { getPhoto, photoUrl } from '@/data/photos'
import { ApiError, toApiError } from '@/services/api'
import { analyzePair } from '@/services/inference'
import { saveInvestigation } from '@/services/storage'
import type { AnalysisOutcome, InvestigationRecord } from '@/types/domain'
import { caseNumber, uid } from '@/utils/id'
import { readImageDimensions, validateImageFile } from '@/utils/image'

export interface WorkspaceImage {
  source: 'upload' | 'fixture'
  photoId: string | null
  file: File | null
  url: string
  name: string
  type: string
  size: number | null
  width: number | null
  height: number | null
}

export type WorkspaceStatus = 'idle' | 'loading' | 'success' | 'error'

export interface WorkspaceState {
  caseNumber: string
  createdAt: number
  image: WorkspaceImage | null
  imageError: string | null
  caption: string
  status: WorkspaceStatus
  outcome: AnalysisOutcome | null
  error: ApiError | null
  analyzed: { caption: string; imageUrl: string } | null
  savedRecordId: string | null
  startedAt: number | null
}

type Action =
  | { type: 'image'; image: WorkspaceImage | null }
  | { type: 'imageError'; message: string | null }
  | { type: 'caption'; caption: string }
  | { type: 'start' }
  | { type: 'success'; outcome: AnalysisOutcome; analyzed: { caption: string; imageUrl: string } }
  | { type: 'error'; error: ApiError }
  | { type: 'cancel' }
  | { type: 'clearResult' }
  | { type: 'saved'; id: string }
  | { type: 'reset' }
  | { type: 'restore'; state: Partial<WorkspaceState> }

function initialState(): WorkspaceState {
  return {
    caseNumber: caseNumber(),
    createdAt: Date.now(),
    image: null,
    imageError: null,
    caption: '',
    status: 'idle',
    outcome: null,
    error: null,
    analyzed: null,
    savedRecordId: null,
    startedAt: null,
  }
}

function reducer(state: WorkspaceState, action: Action): WorkspaceState {
  switch (action.type) {
    case 'image':
      return {
        ...state,
        image: action.image,
        imageError: null,
        status: 'idle',
        outcome: null,
        error: null,
        analyzed: null,
        savedRecordId: null,
      }
    case 'imageError':
      return { ...state, imageError: action.message }
    case 'caption':
      return state.status === 'error'
        ? { ...state, caption: action.caption, status: state.outcome ? 'success' : 'idle', error: null }
        : { ...state, caption: action.caption }
    case 'start':
      return { ...state, status: 'loading', error: null, startedAt: Date.now() }
    case 'success':
      return {
        ...state,
        status: 'success',
        outcome: action.outcome,
        analyzed: action.analyzed,
        error: null,
        savedRecordId: null,
        startedAt: null,
      }
    case 'error':
      return { ...state, status: 'error', error: action.error, startedAt: null }
    case 'cancel':
      return { ...state, status: state.outcome ? 'success' : 'idle', startedAt: null }
    case 'clearResult':
      return { ...state, status: 'idle', outcome: null, analyzed: null, error: null, savedRecordId: null }
    case 'saved':
      return { ...state, savedRecordId: action.id }
    case 'reset':
      return initialState()
    case 'restore':
      return { ...initialState(), ...action.state }
  }
}

interface WorkspaceValue {
  state: WorkspaceState
  loadFile: (file: File) => Promise<boolean>
  loadFixture: (photoId: string, caption?: string) => void
  clearImage: () => void
  setCaption: (caption: string) => void
  setImageError: (message: string | null) => void
  analyze: () => Promise<void>
  cancel: () => void
  clearResult: () => void
  reset: () => void
  save: () => Promise<InvestigationRecord>
  restore: (record: InvestigationRecord) => void
}

const WorkspaceContext = createContext<WorkspaceValue | null>(null)

function revokeIfUpload(image: WorkspaceImage | null) {
  if (image?.source === 'upload') URL.revokeObjectURL(image.url)
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const stateRef = useRef(state)
  stateRef.current = state
  const abortRef = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      abortRef.current?.abort()
      revokeIfUpload(stateRef.current.image)
    },
    [],
  )

  const loadFile = useCallback(async (file: File) => {
    const check = validateImageFile(file)
    if (!check.ok) {
      dispatch({ type: 'imageError', message: check.reason })
      return false
    }
    const url = URL.createObjectURL(file)
    try {
      const { width, height } = await readImageDimensions(url)
      abortRef.current?.abort()
      revokeIfUpload(stateRef.current.image)
      dispatch({
        type: 'image',
        image: {
          source: 'upload',
          photoId: null,
          file,
          url,
          name: file.name || 'pasted-image',
          type: file.type || 'image/*',
          size: file.size,
          width,
          height,
        },
      })
      return true
    } catch {
      URL.revokeObjectURL(url)
      dispatch({ type: 'imageError', message: 'The image could not be decoded. It may be corrupted or truncated.' })
      return false
    }
  }, [])

  const loadFixture = useCallback((photoId: string, caption?: string) => {
    const photo = getPhoto(photoId)
    if (!photo) return
    abortRef.current?.abort()
    revokeIfUpload(stateRef.current.image)
    dispatch({
      type: 'image',
      image: {
        source: 'fixture',
        photoId,
        file: null,
        url: photo.src,
        name: `${photoId}.jpg`,
        type: 'image/jpeg',
        size: null,
        width: photo.width,
        height: photo.height,
      },
    })
    if (caption !== undefined) dispatch({ type: 'caption', caption })
  }, [])

  const clearImage = useCallback(() => {
    abortRef.current?.abort()
    revokeIfUpload(stateRef.current.image)
    dispatch({ type: 'image', image: null })
  }, [])

  const setCaption = useCallback((caption: string) => dispatch({ type: 'caption', caption }), [])
  const setImageError = useCallback((message: string | null) => dispatch({ type: 'imageError', message }), [])

  const analyze = useCallback(async () => {
    const current = stateRef.current
    if (!current.image) {
      dispatch({ type: 'error', error: new ApiError('validation', 'Add a photograph before running the analysis.') })
      return
    }
    const caption = current.caption.trim()
    if (!caption) {
      dispatch({ type: 'error', error: new ApiError('validation', 'Write a caption before running the analysis.') })
      return
    }
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const image = current.image
    dispatch({ type: 'start' })
    try {
      const outcome = await analyzePair({
        image:
          image.source === 'fixture' && image.photoId
            ? { kind: 'fixture', photoId: image.photoId }
            : { kind: 'upload', file: image.file as File },
        caption,
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      dispatch({ type: 'success', outcome, analyzed: { caption, imageUrl: image.url } })
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.kind === 'aborted') {
        dispatch({ type: 'cancel' })
        return
      }
      dispatch({ type: 'error', error: apiError })
    } finally {
      if (abortRef.current === controller) abortRef.current = null
    }
  }, [])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const clearResult = useCallback(() => dispatch({ type: 'clearResult' }), [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    revokeIfUpload(stateRef.current.image)
    dispatch({ type: 'reset' })
  }, [])

  const save = useCallback(async () => {
    const current = stateRef.current
    if (!current.outcome || !current.image || !current.analyzed) throw new Error('Run an analysis before saving.')
    const id = current.savedRecordId ?? uid('inv')
    const record: InvestigationRecord = {
      id,
      caseNumber: current.caseNumber,
      createdAt: current.createdAt,
      savedAt: Date.now(),
      caption: current.analyzed.caption,
      image: {
        name: current.image.name,
        type: current.image.type,
        size: current.image.size,
        width: current.image.width,
        height: current.image.height,
        source: current.image.source,
        photoId: current.image.photoId,
        blob: current.image.source === 'upload' ? current.image.file : null,
      },
      outcome: current.outcome,
      mode: current.outcome.provenance === 'fixture' ? 'demo' : 'live',
    }
    await saveInvestigation(record)
    dispatch({ type: 'saved', id })
    return record
  }, [])

  const restore = useCallback((record: InvestigationRecord) => {
    abortRef.current?.abort()
    revokeIfUpload(stateRef.current.image)
    const blob = record.image.blob
    const url = blob ? URL.createObjectURL(blob) : (photoUrl(record.image.photoId) ?? '')
    const image: WorkspaceImage | null = url
      ? {
          source: blob ? 'upload' : 'fixture',
          photoId: blob ? null : record.image.photoId,
          file: blob ? new File([blob], record.image.name, { type: record.image.type }) : null,
          url,
          name: record.image.name,
          type: record.image.type,
          size: record.image.size,
          width: record.image.width,
          height: record.image.height,
        }
      : null
    dispatch({
      type: 'restore',
      state: {
        caseNumber: record.caseNumber,
        createdAt: record.createdAt,
        image,
        caption: record.caption,
        status: 'success',
        outcome: record.outcome,
        analyzed: { caption: record.caption, imageUrl: url },
        savedRecordId: record.id,
      },
    })
  }, [])

  const value = useMemo(
    () => ({
      state,
      loadFile,
      loadFixture,
      clearImage,
      setCaption,
      setImageError,
      analyze,
      cancel,
      clearResult,
      reset,
      save,
      restore,
    }),
    [state, loadFile, loadFixture, clearImage, setCaption, setImageError, analyze, cancel, clearResult, reset, save, restore],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace(): WorkspaceValue {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider')
  return ctx
}
