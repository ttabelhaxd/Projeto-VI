import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Search, X, Trophy, Filter, GitCompare, BarChart3 } from 'lucide-react';
import * as d3 from 'd3';
import elixirIcon from '../assets/Elixir.png';
import crownIcon from '../assets/Crown.png';
import { useLocation } from 'react-router-dom';

const ComparisonRadarChart = React.memo(({ decks, isOpen, onClose }) => {
  const svgRef = useRef();
  const tooltipRef = useRef();

  useEffect(() => {
    if (!isOpen || !decks || decks.length === 0) return;

    d3.select(svgRef.current).selectAll("*").remove();
    d3.select(tooltipRef.current).style('opacity', 0);

    const width = 800;
    const height = 700;
    const margin = { top: 100, right: 200, bottom: 100, left: 100 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current)
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left + innerWidth / 2}, ${margin.top + innerHeight / 2})`);

    const metrics = [
      { 
        axis: 'Usage', 
        key: 'usage', 
        format: (v) => v.toLocaleString(),
        normalize: (v, max) => v / max * 100
      },
      { 
        axis: 'Win Rate', 
        key: 'win_rate', 
        format: (v) => `${v}%`,
        normalize: (v, max) => v 
      },
      { 
        axis: 'Avg Crowns', 
        key: 'avg_crowns', 
        format: (v) => v.toFixed(2),
        normalize: (v, max) => v / max * 100
      },
      { 
        axis: 'Wins', 
        key: 'wins', 
        format: (v) => v.toLocaleString(),
        normalize: (v, max) => v / max * 100
      },
      { 
        axis: 'Avg Elixir', 
        key: 'avg_elixir', 
        format: (v) => v.toFixed(1),
        normalize: (v, max) => v / max * 100
      },
    ];

   
    const maxValues = {};
    metrics.forEach(metric => {
      if (metric.key === 'win_rate') {
        maxValues[metric.key] = 100;
      } else if (metric.key === 'avg_crowns') {
        maxValues[metric.key] = 3;
      } else if (metric.key === 'avg_elixir') {
        maxValues[metric.key] = 5;
      } else {
        maxValues[metric.key] = Math.max(...decks.map(d => d[metric.key]));
      }
    });

    const radius = Math.min(innerWidth, innerHeight) / 2 - 40;
    const angleSlice = (2 * Math.PI) / metrics.length;

    const colorScale = d3.scaleOrdinal()
      .domain(decks.map((_, i) => i))
      .range(['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6']);

    
    const rScale = d3.scaleLinear()
      .domain([0, 100])
      .range([0, radius]);

 
    const levels = 5;
    for (let level = 1; level <= levels; level++) {
      const levelFactor = radius * (level / levels);
      
      svg.append('circle')
        .attr('cx', 0)
        .attr('cy', 0)
        .attr('r', levelFactor)
        .style('fill', 'none')
        .style('stroke', '#e5e7eb')
        .style('stroke-width', '1px');

      svg.append('text')
        .attr('x', 5)
        .attr('y', -levelFactor + 2)
        .attr('dy', '0.35em')
        .style('font-size', '10px')
        .style('fill', '#6b7280')
        .text(`${level * 20}%`);
    }

    
    metrics.forEach((metric, i) => {
      const angle = angleSlice * i - Math.PI / 2;

      const lineCoordinates = [
        [0, 0],
        [radius * Math.cos(angle), radius * Math.sin(angle)]
      ];

      const axisLine = d3.line();
      svg.append('path')
        .datum(lineCoordinates)
        .attr('d', axisLine)
        .style('stroke', '#9ca3af')
        .style('stroke-width', '1px');

      svg.append('text')
        .attr('x', (radius + 15) * Math.cos(angle))
        .attr('y', (radius + 15) * Math.sin(angle))
        .attr('dy', '0.35em')
        .style('font-size', '12px')
        .style('font-weight', 'bold')
        .style('fill', '#374151')
        .style('text-anchor', 'middle')
        .text(metric.axis);
    });

    decks.forEach((deck, deckIndex) => {
      const radarLine = d3.lineRadial()
        .radius(d => rScale(d.normalizedValue))
        .angle((d, i) => i * angleSlice)
        .curve(d3.curveLinearClosed);

      const deckData = metrics.map(metric => {
        const rawValue = deck[metric.key];
        const normalizedValue = metric.normalize(rawValue, maxValues[metric.key]);
        return {
          value: rawValue,
          normalizedValue: normalizedValue,
          metric: metric,
          axis: metric.axis,
          formattedValue: metric.format(rawValue)
        };
      });

      svg.append('path')
        .datum(deckData)
        .attr('d', radarLine)
        .style('fill', colorScale(deckIndex))
        .style('stroke', colorScale(deckIndex))
        .style('stroke-width', '2px')
        .style('fill-opacity', 0.1)
        .style('stroke-opacity', 0.8);

      const coordinates = deckData.map((data, i) => {
        const angle = angleSlice * i - Math.PI / 2;
        return {
          x: rScale(data.normalizedValue) * Math.cos(angle),
          y: rScale(data.normalizedValue) * Math.sin(angle),
          value: data.value,
          formattedValue: data.formattedValue,
          axis: data.axis,
          deck: deck,
          deckIndex: deckIndex,
          metric: data.metric,
          normalizedValue: data.normalizedValue,
          deckName: `Deck ${deckIndex + 1}`
        };
      });

      svg.selectAll(`.radar-circle-${deckIndex}`)
        .data(coordinates)
        .enter()
        .append('circle')
        .attr('cx', d => d.x)
        .attr('cy', d => d.y)
        .attr('r', 5)
        .style('fill', colorScale(deckIndex))
        .style('stroke', '#fff')
        .style('stroke-width', '2px')
        .style('cursor', 'pointer')
        .on('mouseover', function(event, d) {
          const statsHtml = `
            <div class="font-bold text-sm mb-2">${d.deckName}</div>
            <div class="space-y-1 text-xs">
              <div class="flex justify-between">
                <span>Usage:</span>
                <span class="font-bold">${d.deck.usage.toLocaleString()}</span>
              </div>
              <div class="flex justify-between">
                <span>Win Rate:</span>
                <span class="font-bold">${d.deck.win_rate}%</span>
              </div>
              <div class="flex justify-between">
                <span>Wins:</span>
                <span class="font-bold">${d.deck.wins.toLocaleString()}</span>
              </div>
              <div class="flex justify-between">
                <span>Avg Crowns:</span>
                <span class="font-bold">${d.deck.avg_crowns.toFixed(2)}</span>
              </div>
              <div class="flex justify-between">
                <span>Avg Elixir:</span>
                <span class="font-bold">${d.deck.avg_elixir.toFixed(1)}</span>
              </div>
              <div class="border-t border-gray-600 mt-1 pt-1">
                <div class="flex justify-between">
                  <span>${d.axis}:</span>
                  <span class="font-bold">${d.formattedValue}</span>
                </div>
                <div class="text-gray-300 text-xs">
                  Normalized: ${d.normalizedValue.toFixed(1)}%
                </div>
              </div>
            </div>
          `;

          d3.select(tooltipRef.current)
            .style('opacity', 1)
            .html(statsHtml)
            .style('left', (event.pageX + 15) + 'px')
            .style('top', (event.pageY - 15) + 'px');

          d3.select(this)
            .transition()
            .duration(200)
            .attr('r', 7)
            .style('stroke-width', '3px');
        })
        .on('mouseout', function() {
          d3.select(tooltipRef.current).style('opacity', 0);
          d3.select(this)
            .transition()
            .duration(200)
            .attr('r', 5)
            .style('stroke-width', '2px');
        });
    });

    const legend = svg.append('g')
      .attr('transform', `translate(${radius + 60}, ${-radius})`);

    legend.append('text')
      .attr('x', 0)
      .attr('y', -20)
      .style('font-size', '14px')
      .style('font-weight', 'bold')
      .style('fill', '#374151')
      .text('Selected Decks');

    decks.forEach((deck, i) => {
      const legendItem = legend.append('g')
        .attr('transform', `translate(0, ${i * 30})`);

      legendItem.append('rect')
        .attr('x', 0)
        .attr('y', 0)
        .attr('width', 20)
        .attr('height', 20)
        .style('fill', colorScale(i))
        .style('opacity', 0.7)
        .style('rx', 4);

      legendItem.append('text')
        .attr('x', 30)
        .attr('y', 12)
        .style('font-size', '12px')
        .style('font-weight', 'bold')
        .style('fill', '#374151')
        .text(`Deck ${i + 1}`);
    });

    svg.append('text')
      .attr('x', 0)
      .attr('y', radius + 60)
      .attr('text-anchor', 'middle')
      .style('font-size', '11px')
      .style('fill', '#6b7280')
      .text('Values normalized per-metric for comparison (0-100% scale) • Hover points for detailed stats');

  }, [decks, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-7xl w-full max-h-[95vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-gray-900">Deck Comparison Radar Chart</h3>
              <p className="text-gray-600 mt-1 text-lg">
                Comparing {decks?.length || 0} decks across multiple metrics
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <X size={24} />
            </button>
          </div>
        </div>
        
        <div className="p-6">
          {decks && decks.length > 0 ? (
            <div className="flex flex-col items-center">
              <div className="w-full overflow-x-auto">
                <svg 
                  ref={svgRef} 
                  className="mx-auto"
                  style={{ minWidth: '800px' }}
                ></svg>
              </div>
              <div 
                ref={tooltipRef} 
                className="fixed bg-gray-900 text-white px-4 py-3 rounded-lg text-sm pointer-events-none opacity-0 transition-opacity z-50 shadow-xl border border-gray-700 max-w-xs"
              ></div>
              
              <div className="mt-8 w-full">
                <h4 className="text-xl font-bold text-gray-900 mb-6">Deck Compositions</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="px-6 py-4 text-left font-bold text-gray-900 border-b-2 border-gray-300">Deck</th>
                        <th className="px-6 py-4 text-left font-bold text-gray-900 border-b-2 border-gray-300">Cards</th>
                      </tr>
                    </thead>
                    <tbody>
                      {decks.map((deck, index) => (
                        <tr key={index} className="border-b border-gray-200 hover:bg-gray-50">
                          <td className="px-6 py-4 font-semibold text-gray-900">
                            <div className="flex items-center gap-3">
                              <div 
                                className="w-4 h-4 rounded-full"
                                style={{ backgroundColor: ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6'][index] }}
                              ></div>
                              <span>Deck {index + 1}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-wrap gap-2">
                              {deck.cards.map((card, cardIndex) => (
                                <div key={cardIndex} className="flex flex-col items-center">
                                  <img
                                    src={card.image}
                                    alt={card.name}
                                    className="w-12 h-14 rounded-lg shadow-sm border border-gray-300"
                                    title={card.name}
                                  />
                                 
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Detailed comparison table */}
              <div className="mt-8 w-full">
                <h4 className="text-xl font-bold text-gray-900 mb-6">Performance Comparison</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="px-6 py-4 text-left font-bold text-gray-900 border-b-2 border-gray-300">Metric</th>
                        {decks.map((deck, index) => (
                          <th key={index} className="px-6 py-4 text-center font-bold border-b-2 border-gray-300">
                            <div className="flex items-center justify-center gap-3">
                              <div 
                                className="w-4 h-4 rounded-full"
                                style={{ backgroundColor: ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6'][index] }}
                              ></div>
                              <span>Deck {index + 1}</span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { key: 'usage', label: 'Usage', format: (v) => v.toLocaleString() },
                        { key: 'win_rate', label: 'Win Rate', format: (v) => `${v}%` },
                        { key: 'avg_crowns', label: 'Avg Crowns', format: (v) => v.toFixed(2) },
                        { key: 'wins', label: 'Total Wins', format: (v) => v.toLocaleString() },
                        { key: 'avg_elixir', label: 'Avg Elixir', format: (v) => v.toFixed(1) },
                      ].map(metric => (
                        <tr key={metric.key} className="border-b border-gray-200 hover:bg-gray-50">
                          <td className="px-6 py-4 font-semibold text-gray-900">{metric.label}</td>
                          {decks.map((deck, index) => (
                            <td key={index} className="px-6 py-4 text-center font-medium">
                              {metric.format(deck[metric.key])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <BarChart3 size={64} className="mx-auto mb-4 opacity-50" />
              <p className="text-lg">No decks selected for comparison</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

ComparisonRadarChart.displayName = 'ComparisonRadarChart';

const DeckItem = React.memo(({ deck, selectedCards, isSelected, onSelect, onDeselect }) => {
  return (
    <div className={`rounded-xl p-5 border-2 transition ${
      isSelected 
        ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200' 
        : 'border-gray-200 bg-gray-50 hover:border-blue-300'
    }`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex gap-6 text-sm">
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Usage</div>
            <div className="text-gray-900 font-bold text-lg">{deck.usage.toLocaleString()}</div>
          </div>
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Wins</div>
            <div className="text-green-600 font-bold text-lg">{deck.wins.toLocaleString()}</div>
          </div>
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Win Rate</div>
            <div className="text-blue-600 font-bold text-lg">{deck.win_rate}%</div>
          </div>
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Avg Crowns</div>
            <div className="text-yellow-600 font-bold text-lg flex items-center gap-1">
              {deck.avg_crowns.toFixed(2)}
              <img src={crownIcon} alt="Crown" className="w-4 h-4 inline-block" />
            </div>
          </div>
          <div className="text-center">
            <div className="text-gray-600 text-xs mb-1">Avg Elixir</div>
            <div className="text-purple-600 font-bold text-lg flex items-center gap-1">
              {deck.avg_elixir.toFixed(1)}
              <img src={elixirIcon} alt="Elixir" className="w-4 h-4 inline-block" />
            </div>
          </div>
        </div>
        
        <div className="flex gap-2">
          {isSelected ? (
            <button
              onClick={() => onDeselect(deck)}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition flex items-center gap-2"
            >
              <X size={16} />
              Remove
            </button>
          ) : (
            <button
              onClick={() => onSelect(deck)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
            >
              <GitCompare size={16} />
              Compare
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {deck.cards.map((card) => {
          const isCardSelected = selectedCards.find(sc => sc.id === card.id);
          return (
            <div key={`${deck.deck}-${card.id}`} className="relative group">
              <img
                src={card.image}
                alt={card.name}
                className={`w-16 h-20 rounded-lg shadow-lg transition ${
                  isCardSelected ? 'border-2 border-yellow-400 ring-2 ring-yellow-400/50' : 'border border-gray-300'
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
  const location = useLocation();
  const [allCards, setAllCards] = useState([]);
  const [allDecks, setAllDecks] = useState([]);
  const [selectedCards, setSelectedCards] = useState([]);
  const [selectedDecks, setSelectedDecks] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredDecks, setFilteredDecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  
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
    const searchParams = new URLSearchParams(location.search);
    const cardNames = searchParams.getAll('card');
    
    if (cardNames.length > 0 && allCards.length > 0) {
      console.log('URL card names:', cardNames);
      console.log('All cards available:', allCards.length);
      
      const cardsFromUrl = cardNames
        .map(name => {
          const foundCard = allCards.find(card => 
            card.name === name || 
            card.card === name ||
            card.name?.toLowerCase() === name.toLowerCase() ||
            card.card?.toLowerCase() === name.toLowerCase()
          );
          console.log(`Looking for card "${name}":`, foundCard);
          return foundCard;
        })
        .filter(card => card !== undefined);
      
      console.log('Cards found from URL:', cardsFromUrl);
      
      if (cardsFromUrl.length > 0) {
        setSelectedCards(cardsFromUrl);
        
        setTimeout(() => {
          const cardSection = document.querySelector('[class*="SelectedCards"]') || 
                            document.querySelector('h2');
          if (cardSection) {
            cardSection.scrollIntoView({ behavior: 'smooth' });
          }
        }, 500);
      }
    }
  }, [location.search, allCards]);

  useEffect(() => {
    fetch('/data/processed/card_details.json')
      .then(res => res.json())
      .then(data => {
        console.log('Loaded cards:', data.length);
        setAllCards(data);
      })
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
      console.log('Filtering decks with card IDs:', selectedCardIds);
      matching = matching.filter(deck => {
        const deckCardIds = deck.cards.map(c => c.id);
        return selectedCardIds.every(selectedId => deckCardIds.includes(selectedId));
      });
      console.log('Found matching decks:', matching.length);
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

  const handleDeckSelect = useCallback((deck) => {
    if (selectedDecks.length < 5 && !selectedDecks.find(d => d.deck === deck.deck)) {
      setSelectedDecks(prev => [...prev, deck]);
    }
  }, [selectedDecks]);

  const handleDeckDeselect = useCallback((deck) => {
    setSelectedDecks(prev => prev.filter(d => d.deck !== deck.deck));
  }, []);

  const clearCardSelection = useCallback(() => {
    setSelectedCards([]);
  }, []);

  const clearDeckSelection = useCallback(() => {
    setSelectedDecks([]);
  }, []);

  const resetFilters = useCallback(() => {
    setMinUsage(0);
    setMinWinRate(0);
    setSortBy('usage');
  }, []);

  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  const openComparisonModal = useCallback(() => {
    setShowComparisonModal(true);
  }, []);

  const closeComparisonModal = useCallback(() => {
    setShowComparisonModal(false);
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
      <div className="flex flex-col mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Deck Finder & Comparator</h1>
        <p className="text-gray-600">
          Find decks and compare their performance metrics
        </p>
        {/* Add a debug message to show if cards were loaded from URL */}
        {location.search.includes('card=') && (
          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded">
            <p className="text-sm text-blue-700">
              {selectedCards.length > 0 
                ? `Loaded ${selectedCards.length} cards from URL` 
                : 'Processing URL parameters...'}
            </p>
          </div>
        )}
      </div>

      {/* Selected Decks Comparison Panel */}
      {selectedDecks.length > 0 && (
        <div className="bg-blue-50 rounded-xl p-6 mb-6 border-2 border-blue-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <GitCompare size={20} />
                Selected for Comparison ({selectedDecks.length}/5)
              </h2>
              <p className="text-gray-600 text-sm mt-1">
                Select up to 5 decks to compare their performance
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={openComparisonModal}
                disabled={selectedDecks.length < 2}
                className={`px-4 py-2 rounded-lg transition flex items-center gap-2 ${
                  selectedDecks.length >= 2
                    ? 'bg-green-600 text-white hover:bg-green-700'
                    : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                }`}
              >
                <BarChart3 size={16} />
                Compare {selectedDecks.length} Decks
              </button>
              <button
                onClick={clearDeckSelection}
                className="px-4 py-2 bg-red-100 text-red-700 rounded-lg transition flex items-center gap-2 hover:bg-red-200"
              >
                <X size={16} />
                Clear All
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {selectedDecks.map((deck, index) => (
              <div key={deck.deck} className="bg-white rounded-lg p-4 border border-blue-300">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-blue-700">Deck {index + 1}</span>
                  <button
                    onClick={() => handleDeckDeselect(deck)}
                    className="p-1 hover:bg-red-100 rounded transition"
                  >
                    <X size={14} className="text-red-500" />
                  </button>
                </div>
                <div className="text-sm text-gray-600 space-y-1">
                  <div>Usage: {deck.usage.toLocaleString()}</div>
                  <div>Win Rate: {deck.win_rate}%</div>
                  <div>Wins: {deck.wins.toLocaleString()}</div>
                  <div>Avg Crowns: {deck.avg_crowns.toFixed(2)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Card Selection Panel */}
      <div className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-200 relative">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">Selected Cards ({selectedCards.length}/8)</h2>
          {selectedCards.length > 0 && (
            <button
              onClick={clearCardSelection}
              className="px-4 py-2 bg-red-100 text-red-700 rounded-lg transition flex items-center gap-2 hover:bg-red-200"
            >
              <X size={16} />
              Clear All
            </button>
          )}
        </div>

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

      {/* Decks List */}
      <div className="bg-gray-50 rounded-xl p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">
            {selectedCards.length === 0 ? `Top ${filteredDecks.length} Decks` : `${filteredDecks.length} Matching Decks`}
          </h2>
          {selectedDecks.length > 0 && (
            <div className="text-sm text-blue-600 font-medium">
              {selectedDecks.length} deck(s) selected
            </div>
          )}
        </div>

        {filteredDecks.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Trophy size={64} className="mx-auto mb-4 opacity-50" />
            <p className="text-lg">No decks found</p>
            <p className="text-sm mt-2">Try adjusting your filters or card selection</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDecks.map((deck) => (
              <DeckItem 
                key={deck.deck}
                deck={deck} 
                selectedCards={selectedCards}
                isSelected={selectedDecks.some(d => d.deck === deck.deck)}
                onSelect={handleDeckSelect}
                onDeselect={handleDeckDeselect}
              />
            ))}
          </div>
        )}
      </div>

      <ComparisonRadarChart 
        decks={selectedDecks}
        isOpen={showComparisonModal}
        onClose={closeComparisonModal}
      />
    </div>
  );
}