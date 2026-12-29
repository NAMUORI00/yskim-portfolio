import { lazy, Suspense } from "react";
import { Redirect, Route, Switch } from "wouter";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./site/Home";
import NotFound from "./site/NotFound";
import ProjectPage from "./site/ProjectPage";

// A4 인쇄본과 편집 화면은 그 주소를 열 때만 불러옵니다.
const Print = lazy(() => import("./print/Print"));
const Admin = lazy(() => import("./admin/Admin"));

const toHome = () => <Redirect to="/" replace />;

function Routes() {
  return (
    <Suspense fallback={null}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/projects/:slug">{params => <ProjectPage slug={params.slug} />}</Route>
        <Route path="/print" component={Print} />
        <Route path="/admin" component={Admin} />
        {/* 예전 주소 */}
        <Route path="/cv">{() => <Redirect to="/print" replace />}</Route>
        <Route path="/portfolio">{toHome}</Route>
        <Route path="/insights">{toHome}</Route>
        <Route path="/research/:slug">{toHome}</Route>
        <Route path="/design/*">{toHome}</Route>
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <Routes />
      </LanguageProvider>
    </ThemeProvider>
  );
}
