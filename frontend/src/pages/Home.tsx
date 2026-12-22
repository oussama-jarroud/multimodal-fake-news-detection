import EntryIndex from '@/components/home/EntryIndex'
import Hero from '@/components/home/Hero'
import MethodDiagram from '@/components/home/MethodDiagram'
import ProblemChapter from '@/components/home/ProblemChapter'
import ThreeStories from '@/components/home/ThreeStories'

export default function Home() {
  return (
    <>
      <title>CONTEXT. — Look beyond what you see</title>
      <Hero />
      <ThreeStories />
      <ProblemChapter />
      <MethodDiagram />
      <EntryIndex />
    </>
  )
}
