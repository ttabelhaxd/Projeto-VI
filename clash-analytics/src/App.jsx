import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import NavBar from "./components/NavBar";
import CrownsArena from "./pages/CrownsArena";
import CardUseRate from "./pages/CardUseRate";
import DeckWinRate from "./pages/DeckWinRate";
import ArenaStats from "./pages/ArenaStats";
import Home from "./pages/Home";
import CardComparison from "./pages/CardComparison";

export default function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <NavBar />
        <main>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

          <Routes>
            <Route path="/crowns-arena" element={<CrownsArena />} />
            <Route path="/card-userate" element={<CardUseRate />} />
            <Route path="/deck-winrate" element={<DeckWinRate />} />
            <Route path="/card-comparison" element={<CardComparison />} />
            <Route path="/arena-stats" element={<ArenaStats />} />
          </Routes>
          </div>

          <Routes>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<Home />} />
           
          </Routes>
        </main>
      </div>
    </Router>
  );
}