import {
  ArrowRight,
  BookOpen,
  CornerDownLeft,
  FileSearch,
  FlaskConical,
  History,
  Home,
  Image as ImageIcon,
  Plus,
  Server,
  Search,
  SlidersHorizontal,
  Swords,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { useSystem } from '@/context/SystemContext'
import { useUI } from '@/context/UIContext'
import { useWorkspace } from '@/context/WorkspaceContext'
import { getPhoto } from '@/data/photos'
import { allExamples } from '@/services/fixtures'
import { cn } from '@/utils/cn'
import Dialog from '../ui/Dialog'
import Kbd, { MOD_KEY } from '../ui/Kbd'

interface Command {
  id: string
  group: string
  label: string
  keywords?: string
  icon: LucideIcon
  run: () => void
}

function rank(command: Command, query: string): number {
  const label = command.label.toLowerCase()
  const hay = `${label} ${command.keywords ?? ''} ${command.group}`.toLowerCase()
  if (label.startsWith(query)) return 3
  if (label.includes(query)) return 2
  return query.split(/\s+/).every((part) => hay.includes(part)) ? 1 : 0
}

export default function CommandPalette() {
  const { paletteOpen, setPaletteOpen, setStatusOpen } = useUI()
  const { settings, setMode } = useSystem()
  const workspace = useWorkspace()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const close = useCallback(() => setPaletteOpen(false), [setPaletteOpen])

  const commands = useMemo<Command[]>(() => {
    const go = (to: string) => () => navigate(to)
    const list: Command[] = [
      { id: 'nav-home', group: 'Navigate', label: 'Overview', icon: Home, run: go('/') },
      { id: 'nav-investigate', group: 'Navigate', label: 'Investigation workspace', keywords: 'analyse upload', icon: FileSearch, run: go('/investigate') },
      { id: 'nav-playground', group: 'Navigate', label: 'Context playground', keywords: 'captions variants diff', icon: SlidersHorizontal, run: go('/playground') },
      { id: 'nav-challenge', group: 'Navigate', label: 'Human vs machine challenge', keywords: 'quiz game', icon: Swords, run: go('/challenge') },
      { id: 'nav-research', group: 'Navigate', label: 'Research lab', keywords: 'results metrics models', icon: FlaskConical, run: go('/research') },
      { id: 'nav-history', group: 'Navigate', label: 'Investigation history', keywords: 'saved archive', icon: History, run: go('/history') },
      {
        id: 'act-new',
        group: 'Actions',
        label: 'Start a new investigation',
        keywords: 'reset blank case',
        icon: Plus,
        run: () => {
          workspace.reset()
          navigate('/investigate')
        },
      },
      { id: 'act-ch5', group: 'Actions', label: 'Start a 5-question challenge', icon: Swords, run: go('/challenge?length=5&start=1') },
      { id: 'act-ch10', group: 'Actions', label: 'Start a 10-question challenge', icon: Swords, run: go('/challenge?length=10&start=1') },
      { id: 'act-stories', group: 'Actions', label: 'One image. Three stories.', keywords: 'exhibit home', icon: BookOpen, run: go('/#three-stories') },
      {
        id: 'sys-status',
        group: 'System',
        label: 'Open system status',
        keywords: 'server api health connection',
        icon: Server,
        run: () => setStatusOpen(true),
      },
      {
        id: 'sys-mode',
        group: 'System',
        label: settings.mode === 'demo' ? 'Switch to the live model server' : 'Switch to demo mode',
        keywords: 'mode live demo backend',
        icon: Server,
        run: () => setMode(settings.mode === 'demo' ? 'live' : 'demo'),
      },
    ]
    const sections: [string, string][] = [
      ['methodology', 'Methodology'],
      ['dataset', 'Dataset overview'],
      ['baselines', 'Baseline diagnostics'],
      ['models', 'Model comparison'],
      ['training', 'Training dynamics'],
      ['ablation', 'Paired ranking ablation'],
      ['robustness', 'Robustness evaluation'],
      ['uncertainty', 'Statistical uncertainty'],
      ['errors', 'Error analysis'],
      ['disagreement', 'Model disagreement explorer'],
    ]
    sections.forEach(([id, label]) =>
      list.push({ id: `res-${id}`, group: 'Research', label, keywords: 'research section', icon: FlaskConical, run: go(`/research#${id}`) }),
    )
    allExamples().forEach((example) => {
      const photo = getPhoto(example.photo)
      const original = example.captions.find((c) => c.relation === 'original') ?? example.captions[0]
      if (!photo) return
      list.push({
        id: `ex-${example.id}`,
        group: 'Demonstration examples',
        label: `Investigate: ${photo.title}`,
        keywords: `${photo.subject} example fixture`,
        icon: ImageIcon,
        run: () => {
          workspace.loadFixture(example.photo, original.text)
          navigate('/investigate')
        },
      })
    })
    return list
  }, [navigate, settings.mode, setMode, setStatusOpen, workspace])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands
      .map((command) => ({ command, score: rank(command, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.command)
  }, [commands, query])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    if (!paletteOpen) setQuery('')
  }, [paletteOpen])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const execute = (command: Command) => {
    close()
    window.setTimeout(() => command.run(), 10)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(filtered.length - 1, i + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const command = filtered[active]
      if (command) execute(command)
    }
  }

  let lastGroup = ''

  return (
    <Dialog
      open={paletteOpen}
      onClose={close}
      title="Command palette"
      hideHeader
      size="md"
      placement="top"
      initialFocus={inputRef}
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search aria-hidden className="size-4 shrink-0 text-quiet" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={filtered[active] ? `cmd-${filtered[active].id}` : undefined}
          aria-label="Search commands"
          placeholder="Go to a page, start an investigation, open an example…"
          className="h-14 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
        />
        <Kbd>Esc</Kbd>
      </div>
      <ul ref={listRef} id="command-list" role="listbox" aria-label="Commands" className="max-h-[56vh] overflow-y-auto p-2">
        {filtered.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-quiet">No matching commands.</li>}
        {filtered.map((command, index) => {
          const header = command.group !== lastGroup
          lastGroup = command.group
          const Icon = command.icon
          return (
            <li key={command.id} role="presentation">
              {header && <p className="label-mono px-3 pb-1.5 pt-3 text-quiet">{command.group}</p>}
              <div
                id={`cmd-${command.id}`}
                role="option"
                aria-selected={index === active}
                data-index={index}
                onMouseMove={() => setActive(index)}
                onClick={() => execute(command)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-xs px-3 py-2.5 text-[14px] transition-colors',
                  index === active ? 'bg-ink text-paper' : 'text-ink',
                )}
              >
                <Icon aria-hidden className="size-4 shrink-0 opacity-70" strokeWidth={1.6} />
                <span className="flex-1 truncate">{command.label}</span>
                {index === active ? (
                  <CornerDownLeft aria-hidden className="size-3.5 opacity-70" />
                ) : (
                  <ArrowRight aria-hidden className="size-3.5 opacity-0" />
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <div className="label-mono flex items-center justify-between border-t border-line px-4 py-2.5 text-[10px] text-quiet">
        <span>↑ ↓ navigate · ↵ select</span>
        <span>{MOD_KEY} K toggles this palette</span>
      </div>
    </Dialog>
  )
}
