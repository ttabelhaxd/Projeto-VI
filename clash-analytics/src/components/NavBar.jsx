import { useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import crownIcon from '../assets/Crown.png';
import arenaIcon from '../assets/Arena.png';
import cardIcon from '../assets/Card.png';
import cardsIcon from '../assets/Cards.png';
import decksIcon from '../assets/Deck.png';

const NavBar = () => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navItems = [
    { path: "/crowns-arena", label: "Crowns Per Arena", icon: <img src={crownIcon} alt="Crown" className="w-6 h-6 inline-block" /> },
    { path: "/arena-stats", label: "Arena Stats", icon: <img src={arenaIcon} alt="Arena" className="w-6 h-6 inline-block" /> },
    { path: "/card-usage", label: "Card Usage", icon: <img src={cardIcon} alt="Card" className="w-6 h-6 inline-block" /> },
    { path: "/card-comparison", label: "Card Comparison", icon: <img src={cardsIcon} alt="Cards" className="w-6 h-6 inline-block" /> },
    { path: "/decks", label: "Decks", icon: <img src={decksIcon} alt="Deck" className="w-6 h-6 inline-block" /> },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <header className="w-full bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">⚔️</span>
            </div>
            <div className="flex flex-col">
              <h1 className="text-xl font-bold text-gray-900">Clash Analytics</h1>
              <p className="text-gray-500 text-xs">Battle Statistics & Insights</p>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-4">
            {navItems.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive(item.path)
                    ? 'bg-gray-100 text-black border-b-2 border-black'
                    : 'text-gray-600 hover:text-black hover:bg-gray-50'
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          {/* Mobile menu button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden bg-gray-50 p-2 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
            aria-label="Toggle menu"
          >
            <div className="w-6 h-6 flex flex-col justify-center space-y-1">
              <div className={`h-0.5 bg-gray-600 transition-all duration-300 ${isMobileMenuOpen ? 'rotate-45 translate-y-1.5' : ''}`}></div>
              <div className={`h-0.5 bg-gray-600 transition-all duration-300 ${isMobileMenuOpen ? 'opacity-0' : ''}`}></div>
              <div className={`h-0.5 bg-gray-600 transition-all duration-300 ${isMobileMenuOpen ? '-rotate-45 -translate-y-1.5' : ''}`}></div>
            </div>
          </button>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <nav className="md:hidden border-t border-gray-200 py-4">
            <div className="flex flex-col space-y-2">
              {navItems.map(item => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActive(item.path)
                      ? 'bg-gray-50 text-black border-l-4 border-black'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-black'
                  }`}
                >
                  <span className="text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
};

export default NavBar;
