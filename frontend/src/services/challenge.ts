import challengeJson from '@/data/challengeExamples.json'
import type { ChallengeItem, ChallengeSet } from '@/types/domain'
import { seededRandom, shuffle } from '@/utils/random'
import { api, type RequestOptions } from './api'
import { parseChallengeSet } from './validators'

export function loadLocalChallenge(): ChallengeSet {
  return parseChallengeSet(challengeJson, 'local')
}

export function fetchChallenge(options: RequestOptions = {}): Promise<ChallengeSet> {
  return api.challengeExamples(options)
}

/** Draws a session with labels as balanced as the pool allows, in random order. */
export function drawSession(items: ChallengeItem[], length: number, seed: number): ChallengeItem[] {
  const rand = seededRandom(seed)
  if (items.length <= length) return shuffle(items, rand)
  const positive = shuffle(
    items.filter((i) => i.label === 1),
    rand,
  )
  const negative = shuffle(
    items.filter((i) => i.label === 0),
    rand,
  )
  const unlabeled = shuffle(
    items.filter((i) => i.label === null),
    rand,
  )
  const picked: ChallengeItem[] = []
  const startPositive = rand() < 0.5
  let p = 0
  let n = 0
  while (picked.length < length && (p < positive.length || n < negative.length)) {
    const wantPositive = (picked.length % 2 === 0) === startPositive
    if ((wantPositive && p < positive.length) || n >= negative.length) picked.push(positive[p++])
    else picked.push(negative[n++])
  }
  let u = 0
  while (picked.length < length && u < unlabeled.length) picked.push(unlabeled[u++])
  return shuffle(picked, rand)
}
