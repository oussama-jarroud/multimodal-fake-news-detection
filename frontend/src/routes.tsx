import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'
import PageFallback from './components/layout/PageFallback'
import RootLayout from './components/layout/RootLayout'
import RouteError from './components/layout/RouteError'
import Home from './pages/Home'

/** Route-level code splitting: each page loads on first visit. */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default })

const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'

export const router = createBrowserRouter(
  [
    {
      path: '/',
      Component: RootLayout,
      ErrorBoundary: RouteError,
      HydrateFallback: PageFallback,
      children: [
        { index: true, Component: Home },
        { path: 'investigate', lazy: page(() => import('./pages/Investigate')) },
        { path: 'playground', lazy: page(() => import('./pages/Playground')) },
        { path: 'challenge', lazy: page(() => import('./pages/Challenge')) },
        { path: 'research', lazy: page(() => import('./pages/Research')) },
        { path: 'history', lazy: page(() => import('./pages/History')) },
        { path: '*', lazy: page(() => import('./pages/NotFound')) },
      ],
    },
  ],
  { basename },
)
