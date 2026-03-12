import { createBrowserRouter } from 'react-router-dom'
import { HomePage } from './pages/HomePage.js'
import { EditorPage } from './pages/EditorPage.js'

export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '/doc/:uuid', element: <EditorPage /> },
])
