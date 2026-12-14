import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import Dashboard from "@/pages/Dashboard";
import Home from "@/pages/Home";
import Login from "@/pages/Login";
import Profile from "@/pages/Profile";
import Register from "@/pages/Register";
import CareerExplorer from "@/pages/CareerExplorer";
import SemanticSearch from "@/pages/SemanticSearch";
import Assistant from "@/pages/Assistant";
import CareerIntelligencePage from "@/pages/CareerIntelligencePage";
import RoadmapPage from "@/pages/RoadmapPage";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

function Router() {
  return <Switch><Route path="/" component={Home} /><Route path="/login" component={Login} /><Route path="/register" component={Register} /><Route path="/dashboard" component={Dashboard} /><Route path="/roadmap/:careerId" component={RoadmapPage} /><Route path="/roadmap" component={RoadmapPage} /><Route path="/career-intelligence/:careerId" component={CareerIntelligencePage} /><Route path="/career-intelligence" component={CareerIntelligencePage} /><Route path="/careers/:careerId" component={CareerExplorer} /><Route path="/careers" component={CareerExplorer} /><Route path="/semantic-search" component={SemanticSearch} /><Route path="/assistant" component={Assistant} /><Route path="/profile" component={Profile} /><Route path="/404" component={NotFound} /><Route component={NotFound} /></Switch>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster /><Router /></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
