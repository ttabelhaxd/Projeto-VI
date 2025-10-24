import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import NavBar from "./components/NavBar";
import CardWinRate from "./pages/CardWinRate";
import CardUseRate from "./pages/CardUseRate";
import DeckWinRate from "./pages/DeckWinRate";
import DeckUseRate from "./pages/DeckUseRate";
import ArenaStats from "./pages/ArenaStats";

export default function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <NavBar />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Routes>
            <Route path="/" element={<Navigate to="/card-userate" replace />} />
            <Route path="/card-winrate" element={<CardWinRate />} />
            <Route path="/card-userate" element={<CardUseRate />} />
            <Route path="/deck-winrate" element={<DeckWinRate />} />
            <Route path="/deck-userate" element={<DeckUseRate />} />
            <Route path="/arena-stats" element={<ArenaStats />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}