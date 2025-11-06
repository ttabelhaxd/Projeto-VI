// src/pages/Decks.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search, X, Trophy, Filter } from 'lucide-react';
import elixirIcon from '../assets/Elixir.png';
import crownIcon from '../assets/Crown.png';

// Componente memoizado para cada deck individual
const DeckItem = React.memo(({ deck, selectedCards }) => {
  return (
    <div className="bg-gray-50 rounded-xl p-5 border border-gray-200 hover:border-blue-300 transition">
      <div className="flex items-center gap-6 mb-4">
        <div className="flex gap-6 text-sm">
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Usage</div>
            <div className="text-gray-900 font-bold text-lg">{deck.usage}</div>
          </div>
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Wins</div>
            <div className="text-green-600 font-bold text-lg">{deck.wins}</div>
          </div>
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Win Rate</div>
            <div className="text-blue-600 font-bold text-lg">{deck.win_rate}%</div>
          </div>
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Avg Crowns per Game</div>
            <div className="text-yellow-600 font-bold text-lg flex items-center gap-1">
              {deck.avg_crowns}
              <img src={crownIcon} alt="Crown" className="w-4 h-4 inline-block" />
            </div>
          </div>
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Avg Elixir</div>
            <div className="text-purple-600 font-bold text-lg flex items-center gap-1">
              {deck.avg_elixir}
              <img src={elixirIcon} alt="Elixir" className="w-4 h-4 inline-block" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {deck.cards.map((card, cardIdx) => {
          const isSelected = selectedCards.find(sc => sc.id === card.id);
          return (
            <div key={`${deck.deck}-${card.id}`} className="relative group">
              <img
                src={card.image}
                alt={card.name}
                className={`w-16 h-20 rounded-lg shadow-lg transition ${
                  isSelected ? 'border-2 border-yellow-400 ring-2 ring-yellow-400/50' : 'border border-gray-300'
                }`}
                title={card.name}
                loading="lazy" 
              />
              <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition whitespace-nowrap pointer-events-none z-10">
                {card.name}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

DeckItem.displayName = 'DeckItem';

const SearchResultItem = React.memo(({ card, onSelect }) => {
  return (
    <div
      onClick={() => onSelect(card)}
      className="flex items-center gap-4 p-3 hover:bg-gray-100 cursor-pointer transition border-b border-gray-200"
    >
      <img 
        src={card.image} 
        alt={card.name} 
        className="w-12 h-16 rounded"
        loading="lazy"
      />
      <div className="flex-1">
        <div className="text-gray-900 font-semibold">{card.name}</div>
        <div className="text-sm text-gray-600">
          {card.elixir} elixir • {card.type} • {card.usage_rate}% usage
        </div>
      </div>
    </div>
  );
});

SearchResultItem.displayName = 'SearchResultItem';

export default function Decks() {
  const [allCards, setAllCards] = useState([]);
  const [allDecks, setAllDecks] = useState([]);
  const [selectedCards, setSelectedCards] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredDecks, setFilteredDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [minUsage, setMinUsage] = useState(0);
  const [minWinRate, setMinWinRate] = useState(0);
  const [sortBy, setSortBy] = useState('usage');

  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 150);
    
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    fetch('/data/processed/card_details.json')
      .then(res => res.json())
      .then(data => setAllCards(data))
      .catch(err => console.error('Error loading cards:', err));

    fetch('/data/processed/deck_analysis.json')
      .then(res => res.json())
      .then(data => {
        setAllDecks(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error loading decks:', err);
        setLoading(false);
      });
  }, []);

  const processedDecks = useMemo(() => {
    let matching = allDecks;

    if (selectedCards.length > 0) {
      const selectedCardIds = selectedCards.map(c => c.id);
      matching = matching.filter(deck => {
        const deckCardIds = deck.cards.map(c => c.id);
        return selectedCardIds.every(selectedId => deckCardIds.includes(selectedId));
      });
    }

    matching = matching.filter(deck => 
      deck.usage >= minUsage && deck.win_rate >= minWinRate
    );

    return [...matching].sort((a, b) => {
      if (sortBy === 'usage') return b.usage - a.usage;
      if (sortBy === 'winRate') return b.win_rate - a.win_rate;
      if (sortBy === 'avgCrowns') return b.avg_crowns - a.avg_crowns;
      return 0;
    });
  }, [selectedCards, allDecks, minUsage, minWinRate, sortBy]);

  useEffect(() => {
    setFilteredDecks(processedDecks);
  }, [processedDecks]);

  const searchResults = useMemo(() => {
    if (!debouncedSearchTerm) return [];
    
    const filtered = allCards.filter(card => 
      card.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) &&
      !selectedCards.find(sc => sc.id === card.id)
    );
    
    return filtered.slice(0, 8);
  }, [debouncedSearchTerm, allCards, selectedCards]);

  const handleCardSelect = useCallback((card) => {
    if (selectedCards.length < 8 && !selectedCards.find(c => c.id === card.id)) {
      setSelectedCards(prev => [...prev, card]);
      setSearchTerm('');
    }
  }, [selectedCards]);

  const handleCardRemove = useCallback((cardId) => {
    setSelectedCards(prev => prev.filter(c => c.id !== cardId));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedCards([]);
  }, []);

  const resetFilters = useCallback(() => {
    setMinUsage(0);
    setMinWinRate(0);
    setSortBy('usage');
  }, []);

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-lg p-6 shadow-lg">
        <div className="flex justify-center items-center h-32">
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-2"></div>
            <p className="text-gray-600">Loading deck data...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg p-6 shadow-lg">
      {/* Header */}
      <div className="flex flex-col mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Deck Finder</h1>
        <p className="text-gray-600">
          Find the most popular decks with your favorite cards
        </p>
      </div>

      {/* Card Selection */}
      <div className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-200 relative">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">Selected Cards ({selectedCards.length}/8)</h2>
          {selectedCards.length > 0 && (
            <button
              onClick={clearSelection}
              className="px-4 py-2 bg-red-100 text-red-700 rounded-lg transition flex items-center gap-2 hover:bg-red-200"
            >
              <X size={16} />
              Clear All
            </button>
          )}
        </div>

        {/* Selected Cards Display */}
        <div className="flex flex-wrap gap-3 mb-6 min-h-[80px] p-4 bg-white rounded-lg border border-gray-300">
          {selectedCards.length === 0 ? (
            <div className="text-gray-500 flex items-center justify-center w-full">
              Select up to 8 cards to find matching decks
            </div>
          ) : (
            selectedCards.map(card => (
              <div key={card.id} className="relative group">
                <img
                  src={card.image}
                  alt={card.name}
                  className="w-20 h-24 rounded-lg shadow-lg border-2 border-yellow-400"
                  loading="lazy"
                />
                <button
                  onClick={() => handleCardRemove(card.id)}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                >
                  <X size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Search Bar */}
        <div className="relative">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              value={searchTerm}
              onChange={handleSearchChange}
              placeholder="Search cards..."
              className="w-full pl-10 pr-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={selectedCards.length >= 8}
            />
          </div>

          {/* Search Results Dropdown */}
          {searchResults.length > 0 && (
            <div className="absolute z-50 w-full mt-2 bg-white rounded-lg shadow-lg border border-gray-300 max-h-80 overflow-y-auto">
              {searchResults.map(card => (
                <SearchResultItem 
                  key={card.id} 
                  card={card} 
                  onSelect={handleCardSelect}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Filter size={20} />
            Filters
          </h2>
          <button
            onClick={resetFilters}
            className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded-lg transition hover:bg-gray-300"
          >
            Reset
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-gray-700 text-sm mb-2">
              Min Usage: {minUsage}
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={minUsage}
              onChange={(e) => setMinUsage(Number(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-gray-700 text-sm mb-2">
              Min Win Rate: {minWinRate}%
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={minWinRate}
              onChange={(e) => setMinWinRate(Number(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-gray-700 text-sm mb-2">
              Sort By
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="usage">Usage (Highest)</option>
              <option value="winRate">Win Rate (Highest)</option>
              <option value="avgCrowns">Avg Crowns (Highest)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="bg-gray-50 rounded-xl p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {selectedCards.length === 0 ? `Top ${filteredDecks.length} Decks` : `${filteredDecks.length} Matching Decks`}
          </h2>
        </div>

        {filteredDecks.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Trophy size={64} className="mx-auto mb-4 opacity-50" />
            <p className="text-lg">No decks found</p>
            <p className="text-sm mt-2">Try adjusting your filters or card selection</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDecks.map((deck, idx) => (
              <DeckItem 
                key={deck.deck}
                deck={deck} 
                selectedCards={selectedCards} 
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}