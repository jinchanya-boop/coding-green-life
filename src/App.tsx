import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { TeacherGate } from './components/TeacherGate'
import { StudentProvider, useStudent } from './context/StudentContext'
import Onboarding from './pages/Onboarding'
import StudentWorld from './pages/StudentWorld'
const Mission1GreenDetective = lazy(() => import('./pages/Mission1GreenDetective'))
const Mission2ThinkBeforeCode = lazy(() => import('./pages/Mission2ThinkBeforeCode'))
const Mission3AlgorithmBuilder = lazy(() => import('./pages/Mission3AlgorithmBuilder'))
const Mission4DebugDetective = lazy(() => import('./pages/Mission4DebugDetective'))
const Mission5GreenSorter = lazy(() => import('./pages/Mission5GreenSorter'))
const Mission6CodeBuilder = lazy(() => import('./pages/Mission6CodeBuilder'))
const Mission7GameCreator = lazy(() => import('./pages/Mission7GameCreator'))
const CodingLabHub = lazy(() => import('./pages/CodingLabHub'))
const CodingLabLevel = lazy(() => import('./pages/CodingLabLevel'))
const Assessment = lazy(() => import('./pages/Assessment'))
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'))
const EvidenceReport = lazy(() => import('./pages/EvidenceReport'))
const ClassProgress = lazy(() => import('./pages/ClassProgress'))
const CreatorStudioHub = lazy(() => import('./pages/CreatorStudioHub'))
const NewProject = lazy(() => import('./pages/NewProject'))
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'))
const BrowseProjects = lazy(() => import('./pages/BrowseProjects'))
const GreenPortfolio = lazy(() => import('./pages/GreenPortfolio'))
const SatisfactionSurvey = lazy(() => import('./pages/SatisfactionSurvey'))
const TeacherAccounts = lazy(() => import('./pages/TeacherAccounts'))
const GreenArcade = lazy(() => import('./pages/GreenArcade'))

function RequireProfile({ children }: { children: React.ReactElement }) {
  const { profile } = useStudent()
  if (!profile) return <Navigate to="/" replace />
  return children
}

function RequireMission({ id, children }: { id: string; children: React.ReactElement }) {
  const { profile, isMissionUnlocked } = useStudent()
  if (!profile) return <Navigate to="/" replace />
  if (!isMissionUnlocked(id)) return <Navigate to="/world" replace />
  return children
}

function Routed() {
  const { profile } = useStudent()
  return (
    // Each page is downloaded the first time it is opened (smaller first load on school computers)
    <Suspense fallback={<p className="min-h-screen flex items-center justify-center text-sm text-[var(--color-ink-dim)]">กำลังโหลด...</p>}>
    <Routes>
      <Route path="/" element={profile ? <Navigate to="/world" replace /> : <Onboarding />} />
      <Route
        path="/world"
        element={
          <RequireProfile>
            <StudentWorld />
          </RequireProfile>
        }
      />
      <Route
        path="/mission/m1"
        element={
          <RequireMission id="m1">
            <Mission1GreenDetective />
          </RequireMission>
        }
      />
      <Route
        path="/mission/m2"
        element={
          <RequireMission id="m2">
            <Mission2ThinkBeforeCode />
          </RequireMission>
        }
      />
      <Route
        path="/mission/m3"
        element={
          <RequireMission id="m3">
            <Mission3AlgorithmBuilder />
          </RequireMission>
        }
      />
      <Route
        path="/mission/m4"
        element={
          <RequireMission id="m4">
            <Mission4DebugDetective />
          </RequireMission>
        }
      />
      <Route
        path="/mission/m5"
        element={
          <RequireMission id="m5">
            <Mission5GreenSorter />
          </RequireMission>
        }
      />
      <Route
        path="/mission/m6"
        element={
          <RequireMission id="m6">
            <Mission6CodeBuilder />
          </RequireMission>
        }
      />
      <Route
        path="/mission/m7"
        element={
          <RequireMission id="m7">
            <Mission7GameCreator />
          </RequireMission>
        }
      />
      <Route
        path="/lab"
        element={
          <RequireProfile>
            <CodingLabHub />
          </RequireProfile>
        }
      />
      <Route
        path="/lab/:levelId"
        element={
          <RequireProfile>
            <CodingLabLevel />
          </RequireProfile>
        }
      />
      <Route
        path="/assessment/:type"
        element={
          <RequireProfile>
            <Assessment />
          </RequireProfile>
        }
      />
      {/* every teacher page sits behind one PIN gate */}
      <Route
        element={
          <TeacherGate>
            <Outlet />
          </TeacherGate>
        }
      >
        <Route path="/teacher" element={<TeacherDashboard />} />
        <Route path="/teacher/evidence" element={<EvidenceReport />} />
        <Route path="/teacher/accounts" element={<TeacherAccounts />} />
      </Route>
      <Route
        path="/arcade"
        element={
          <RequireProfile>
            <GreenArcade />
          </RequireProfile>
        }
      />
      <Route
        path="/progress"
        element={
          <RequireProfile>
            <ClassProgress />
          </RequireProfile>
        }
      />
      <Route
        path="/studio"
        element={
          <RequireProfile>
            <CreatorStudioHub />
          </RequireProfile>
        }
      />
      <Route
        path="/studio/new"
        element={
          <RequireProfile>
            <NewProject />
          </RequireProfile>
        }
      />
      <Route
        path="/studio/browse"
        element={
          <RequireProfile>
            <BrowseProjects />
          </RequireProfile>
        }
      />
      <Route
        path="/studio/project/:projectId"
        element={
          <RequireProfile>
            <ProjectDetail />
          </RequireProfile>
        }
      />
      <Route
        path="/portfolio"
        element={
          <RequireProfile>
            <GreenPortfolio />
          </RequireProfile>
        }
      />
      <Route
        path="/survey"
        element={
          <RequireProfile>
            <SatisfactionSurvey />
          </RequireProfile>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}

export default function App() {
  return (
    <StudentProvider>
      <HashRouter>
        <Routed />
      </HashRouter>
    </StudentProvider>
  )
}
