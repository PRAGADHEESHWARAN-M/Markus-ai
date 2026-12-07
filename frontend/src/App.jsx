import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import AppLayout from './layouts/AppLayout.jsx'
import { Skeleton } from './components/ui.jsx'

const Landing = lazy(() => import('./pages/Landing.jsx'))
const Login = lazy(() => import('./pages/AuthPages.jsx').then((m) => ({ default: m.Login })))
const Register = lazy(() => import('./pages/AuthPages.jsx').then((m) => ({ default: m.Register })))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Chat = lazy(() => import('./pages/Chat.jsx'))
const Memory = lazy(() => import('./pages/Memory.jsx'))
const Tasks = lazy(() => import('./pages/Tasks.jsx'))
const Reminders = lazy(() => import('./pages/Reminders.jsx'))
const WebSearch = lazy(() => import('./pages/WebSearch.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const CallingCenter = lazy(() => import('./pages/CallingCenter.jsx'))

export default function App() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl p-10"><Skeleton className="h-48" /></div>}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="chat" element={<Chat />} />
          <Route path="chat/:id" element={<Chat />} />
          <Route path="memory" element={<Memory />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="reminders" element={<Reminders />} />
          <Route path="search" element={<WebSearch />} />
          <Route path="settings" element={<Settings />} />
          <Route path="calling" element={<CallingCenter />} />
          <Route path="profile" element={<Profile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
