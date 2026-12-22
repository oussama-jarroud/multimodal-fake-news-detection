import { RouterProvider } from 'react-router'
import { PrintProvider } from './context/PrintContext'
import { SystemProvider } from './context/SystemContext'
import { ToastProvider } from './context/ToastContext'
import { UIProvider } from './context/UIContext'
import { WorkspaceProvider } from './context/WorkspaceContext'
import { router } from './routes'

export default function App() {
  return (
    <SystemProvider>
      <UIProvider>
        <ToastProvider>
          <PrintProvider>
            <WorkspaceProvider>
              <RouterProvider router={router} />
            </WorkspaceProvider>
          </PrintProvider>
        </ToastProvider>
      </UIProvider>
    </SystemProvider>
  )
}
