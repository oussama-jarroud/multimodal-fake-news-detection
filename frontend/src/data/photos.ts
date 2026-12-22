/**
 * Local photograph assets. Metadata (alt text, provenance, construction notes)
 * lives in demoExamples.json; this module maps photo ids to bundled files.
 */
import demo from './demoExamples.json'
import type { PhotoMeta } from '@/types/domain'
import cityRace from '@/assets/photos/city-race.jpg'
import cityRaceSm from '@/assets/photos/city-race-sm.jpg'
import coachTerminal from '@/assets/photos/coach-terminal.jpg'
import coachTerminalSm from '@/assets/photos/coach-terminal-sm.jpg'
import dryReservoir from '@/assets/photos/dry-reservoir.jpg'
import dryReservoirSm from '@/assets/photos/dry-reservoir-sm.jpg'
import floodStreet from '@/assets/photos/flood-street.jpg'
import floodStreetSm from '@/assets/photos/flood-street-sm.jpg'
import metroPlatform from '@/assets/photos/metro-platform.jpg'
import metroPlatformSm from '@/assets/photos/metro-platform-sm.jpg'
import pressPack from '@/assets/photos/press-pack.jpg'
import pressPackSm from '@/assets/photos/press-pack-sm.jpg'
import rainCrossing from '@/assets/photos/rain-crossing.jpg'
import rainCrossingSm from '@/assets/photos/rain-crossing-sm.jpg'
import smokeRoad from '@/assets/photos/smoke-road.jpg'
import smokeRoadSm from '@/assets/photos/smoke-road-sm.jpg'
import squareGathering from '@/assets/photos/square-gathering.jpg'
import squareGatheringSm from '@/assets/photos/square-gathering-sm.jpg'
import stadiumStand from '@/assets/photos/stadium-stand.jpg'
import stadiumStandSm from '@/assets/photos/stadium-stand-sm.jpg'

const FILES: Record<string, { src: string; srcSm: string }> = {
  'city-race': { src: cityRace, srcSm: cityRaceSm },
  'coach-terminal': { src: coachTerminal, srcSm: coachTerminalSm },
  'dry-reservoir': { src: dryReservoir, srcSm: dryReservoirSm },
  'flood-street': { src: floodStreet, srcSm: floodStreetSm },
  'metro-platform': { src: metroPlatform, srcSm: metroPlatformSm },
  'press-pack': { src: pressPack, srcSm: pressPackSm },
  'rain-crossing': { src: rainCrossing, srcSm: rainCrossingSm },
  'smoke-road': { src: smokeRoad, srcSm: smokeRoadSm },
  'square-gathering': { src: squareGathering, srcSm: squareGatheringSm },
  'stadium-stand': { src: stadiumStand, srcSm: stadiumStandSm },
}

export type Photo = PhotoMeta & { src: string; srcSm: string }

export const PHOTOS: Photo[] = (demo.photos as PhotoMeta[])
  .filter((p) => FILES[p.id])
  .map((p) => ({ ...p, ...FILES[p.id] }))

const BY_ID = new Map(PHOTOS.map((p) => [p.id, p]))

export function getPhoto(id: string | null | undefined): Photo | null {
  return id ? (BY_ID.get(id) ?? null) : null
}

export function photoUrl(id: string | null | undefined, size: 'lg' | 'sm' = 'lg'): string | null {
  const photo = getPhoto(id)
  if (!photo) return null
  return size === 'sm' ? photo.srcSm : photo.src
}

export const ILLUSTRATIVE_CREDIT =
  'Synthetic illustrative image generated for this demonstration. It depicts no documented event, place or person.'
