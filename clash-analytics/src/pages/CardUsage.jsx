import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom"; 
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";
import { GitCompare } from 'lucide-react';

export default function CardUsage() {
  const navigate = useNavigate(); 
  const {
    data: cardData,
    loading: cardLoading,
    error: cardError,
  } = useClashData("cardSummary");
  const {
    data: arenaCardData,
    loading: arenaLoading,
    error: arenaError,
  } = useClashData("cardSummaryArena");
  const scatterRef = useRef();
  const modalRef = useRef();
  const tableRef = useRef();
  const [topN, setTopN] = useState(0);
  const [selectedCard, setSelectedCard] = useState(null);
  const [selectedArenas, setSelectedArenas] = useState([]);
  const [availableArenas, setAvailableArenas] = useState([]);
  const [sortConfig, setSortConfig] = useState({
    key: "usage_rate",
    direction: "desc",
  });
  const [selectedCardsForComparison, setSelectedCardsForComparison] = useState([]);
  const [selectedCardsForDeckAnalysis, setSelectedCardsForDeckAnalysis] = useState([]);

  useEffect(() => {
    if (arenaCardData.length > 0) {
      console.log("Arena card data sample:", arenaCardData[0]);
      console.log("Available fields:", Object.keys(arenaCardData[0]));

      const knightData = arenaCardData.filter(
        (item) => item.card_name === "Knight" || item.card === "Knight"
      );
      console.log("Knight arena data:", knightData);
    }
  }, [arenaCardData]);

  const getArenaNameMap = () => {
    if (!arenaCardData.length) return {};
    const sortedArenas = [
      ...new Set(arenaCardData.map((item) => item.arena)),
    ].sort((a, b) => a - b);
    const arenaMap = {};
    sortedArenas.forEach((arenaId, index) => {
      arenaMap[arenaId] = `Arena ${index + 1}`;
    });
    return arenaMap;
  };

  const arenaNameMap = getArenaNameMap();

  useEffect(() => {
    if (arenaCardData.length > 0) {
      const arenas = [...new Set(arenaCardData.map((item) => item.arena))].sort(
        (a, b) => a - b
      );
      setAvailableArenas(arenas);
    }
  }, [arenaCardData]);

  useEffect(() => {
    if (cardData.length > 0 && topN === 0) {
      setTopN(cardData.length);
    }
  }, [cardData, topN]);

  const scrollToChartAndHighlight = (card) => {
    if (scatterRef.current) {
      scatterRef.current.scrollIntoView({ 
        behavior: "smooth", 
        block: "center" 
      });
    }

    const cardName = card.card.replace(/\s+/g, '-');
    const circle = d3.select(`circle[data-card="${cardName}"]`);
    
    if (!circle.empty()) {
      circle
        .transition()
        .duration(300)
        .attr("r", 12)
        .attr("stroke", "#FF0000")
        .attr("stroke-width", 3)
        .style("opacity", 1);

      setTimeout(() => {
        circle
          .transition()
          .duration(1000)
          .attr("r", 6)
          .attr("stroke", "#333")
          .attr("stroke-width", 1)
          .style("opacity", (d) => (isCardSelectedForComparison(d) || isCardSelectedForDeckAnalysis(d)) ? 1 : 0.7);
      }, 1500);
    }
  };

  const getFilteredData = () => {
    if (selectedArenas.length === 0) {
      return cardData;
    } else {
      const cardMap = new Map();

      let totalDecksSelected = 0;
      const arenaWeights = {};

      selectedArenas.forEach((arena) => {
        const arenaItems = arenaCardData.filter((item) => item.arena === arena);
        if (arenaItems.length > 0) {
          const arenaDecks = arenaItems[0].total_decks;
          arenaWeights[arena] = arenaDecks;
          totalDecksSelected += arenaDecks;
        }
      });

      console.log("Total decks selected:", totalDecksSelected);
      console.log("Arena weights:", arenaWeights);

      arenaCardData.forEach((item) => {
        if (selectedArenas.includes(item.arena)) {
          const cardKey = item.card_name || item.card;
          if (!cardMap.has(cardKey)) {
            cardMap.set(cardKey, {
              card: cardKey,
              card_image: item.card_image, 
              total_usage: 0,
              total_wins: 0,
              weighted_usage_sum: 0,
              arenas: new Set(),
              arena_data: [],
            });
          }

          const card = cardMap.get(cardKey);
          card.total_usage += item.usage;
          card.total_wins += item.wins;
          card.arenas.add(item.arena);

          if (totalDecksSelected > 0) {
            const arenaWeight = arenaWeights[item.arena] / totalDecksSelected;
            card.weighted_usage_sum += item.usage_rate * arenaWeight;
          }

          card.arena_data.push({
            arena: item.arena,
            usage: item.usage,
            wins: item.wins,
            usage_rate: item.usage_rate,
            win_rate: item.win_rate,
            arena_decks: arenaWeights[item.arena],
          });
        }
      });

      const result = Array.from(cardMap.values()).map((card) => {
        const usage_rate = card.weighted_usage_sum;
        const win_rate =
          card.total_usage > 0 ? (card.total_wins / card.total_usage) * 100 : 0;

        return {
          ...card,
          usage_rate: parseFloat(usage_rate.toFixed(2)),
          win_rate: parseFloat(win_rate.toFixed(2)),
          arena_count: card.arenas.size,
          arenas: Array.from(card.arenas),
          total_usage: card.total_usage,
          total_wins: card.total_wins,
          total_decks_selected: totalDecksSelected,
        };
      });

      const knightResult = result.find((card) => card.card === "Knight");
      if (knightResult) {
        console.log("Knight calculation:", {
          usage_rate: knightResult.usage_rate,
          total_usage: knightResult.total_usage,
          total_decks_selected: totalDecksSelected,
          weighted_usage_sum: knightResult.weighted_usage_sum,
        });
      }

      return result;
    }
  };

  const filteredData = getFilteredData();

  const getSortedData = () => {
    if (!filteredData.length) return [];

    const sortedData = [...filteredData].sort((a, b) => {
      let aValue, bValue;

      switch (sortConfig.key) {
        case "card":
          aValue = a.card.toLowerCase();
          bValue = b.card.toLowerCase();
          break;
        case "usage_rate":
          aValue = a.usage_rate;
          bValue = b.usage_rate;
          break;
        case "win_rate":
          aValue = a.win_rate;
          bValue = b.win_rate;
          break;
        case "total_usage":
          aValue = a.total_usage;
          bValue = b.total_usage;
          break;
        default:
          aValue = a.usage_rate;
          bValue = b.usage_rate;
      }

      if (aValue < bValue) {
        return sortConfig.direction === "asc" ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === "asc" ? 1 : -1;
      }
      return 0;
    });

    return topN === filteredData.length
      ? sortedData
      : sortedData.slice(0, topN);
  };

  const sortedData = getSortedData();

  const handleSort = (key) => {
    setSortConfig((prevConfig) => ({
      key,
      direction:
        prevConfig.key === key && prevConfig.direction === "asc"
          ? "desc"
          : "asc",
    }));
  };

  const getSortIndicator = (key) => {
    if (sortConfig.key !== key) return "↕️";
    return sortConfig.direction === "asc" ? "↑" : "↓";
  };

  const getSortKeyDisplayName = (key) => {
    const displayNames = {
      "usage_rate": "Usage Rate",
      "win_rate": "Win Rate", 
      "card": "Card Name",
      "total_usage": "Total Usage"
    };
    return displayNames[key] || key.replace("_", " ");
  };

  const scrollToCard = (cardName) => {
    const cardRow = document.getElementById(`card-row-${cardName}`);
    if (cardRow) {
      cardRow.scrollIntoView({ behavior: "smooth", block: "center" });
      cardRow.classList.add("bg-yellow-200");
      setTimeout(() => {
        cardRow.classList.remove("bg-yellow-200");
        cardRow.classList.add("transition-colors", "duration-1000");
      }, 100);
      setTimeout(() => {
        cardRow.classList.remove("bg-yellow-200", "transition-colors", "duration-1000");
      }, 1100);
    }
  };

  const handleCardComparisonSelect = (card) => {
    setSelectedCardsForComparison(prev => {
      if (prev.some(selected => selected.card === card.card)) {
        return prev.filter(selected => selected.card !== card.card);
      }
      
      if (prev.length < 2) {
        return [...prev, card];
      }
      
      return [prev[1], card];
    });
  };

  const navigateToComparison = () => {
    if (selectedCardsForComparison.length === 2) {
      const card1 = selectedCardsForComparison[0].card;
      const card2 = selectedCardsForComparison[1].card;
      navigate(`/card-comparison?card1=${encodeURIComponent(card1)}&card2=${encodeURIComponent(card2)}`);
    }
  };

  const clearComparisonSelection = () => {
    setSelectedCardsForComparison([]);
  };

  const isCardSelectedForComparison = (card) => {
    return selectedCardsForComparison.some(selected => selected.card === card.card);
  };

  const handleCardSelectForDeckAnalysis = (card) => {
    setSelectedCardsForDeckAnalysis(prev => {
      if (prev.some(selected => selected.card === card.card)) {
        return prev.filter(selected => selected.card !== card.card);
      }
      
      if (prev.length < 8) {
        return [...prev, card];
      }
      
      return prev;
    });
  };

  const navigateToDecksWithCards = () => {
    if (selectedCardsForDeckAnalysis.length > 0) {
      const cardParams = selectedCardsForDeckAnalysis.map(card => 
        `card=${encodeURIComponent(card.card)}`
      ).join('&');
      
      navigate(`/decks?${cardParams}`);
    }
  };

  const clearDeckAnalysisSelection = () => {
    setSelectedCardsForDeckAnalysis([]);
  };

  const isCardSelectedForDeckAnalysis = (card) => {
    return selectedCardsForDeckAnalysis.some(selected => selected.card === card.card);
  };

  useEffect(() => {
    if (!sortedData.length || topN === 0) return;

    const useRates = sortedData.map((d) => d.usage_rate);
    const winRates = sortedData.map((d) => d.win_rate);

    d3.select(scatterRef.current).selectAll("*").remove();

    const margin = { top: 40, right: 30, bottom: 100, left: 80 };
    const width = 800 - margin.left - margin.right;
    const height = 500 - margin.top - margin.bottom;

    const svg = d3
      .select(scatterRef.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3
      .scaleLinear()
      .domain([0, d3.max(useRates)])
      .range([0, width])
      .nice();
    const y = d3
      .scaleLinear()
      .domain([0, d3.max(winRates)])
      .range([height, 0])
      .nice();

    const getColor = (card) => {
      if (isCardSelectedForComparison(card)) {
        return "#DC2626";
      }
      if (isCardSelectedForDeckAnalysis(card)) {
        return "#7C3AED";
      }
      return selectedArenas.length === 0 ? "steelblue" : "orange";
    };

    svg
      .append("g")
      .selectAll("circle")
      .data(sortedData)
      .join("circle")
      .attr("data-card", (d) => d.card.replace(/\s+/g, '-')) 
      .attr("cx", (d) => x(d.usage_rate))
      .attr("cy", (d) => y(d.win_rate))
      .attr("r", 6)
      .attr("fill", (d) => getColor(d))
      .attr("stroke", "#333")
      .attr("stroke-width", 1)
      .style("opacity", (d) => (isCardSelectedForComparison(d) || isCardSelectedForDeckAnalysis(d)) ? 1 : 0.7)
      .on("mouseover", function (event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr("r", 8)
          .style("opacity", 1)
          .style("cursor", "pointer");
      })
      .on("mouseout", function (event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr("r", 6)
          .style("opacity", (d) => (isCardSelectedForComparison(d) || isCardSelectedForDeckAnalysis(d)) ? 1 : 0.7)
          .style("cursor", "default");
      })
      .on("click", function (event, d) {
        scrollToCard(d.card);
      })
      .append("title")
      .text((d) => {
        const baseText = `${d.card}\nUse Rate: ${d.usage_rate}%\nWin Rate: ${d.win_rate}%`;
        if (selectedArenas.length > 0) {
          return `${baseText}\nTotal Usage: ${d.total_usage?.toLocaleString()} decks`;
        }
        return baseText;
      });

    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(
        d3
          .axisBottom(x)
          .ticks(10)
          .tickFormat((d) => `${d}%`)
      )
      .attr("color", "#333")
      .style("font-size", "12px");

    svg
      .append("g")
      .call(
        d3
          .axisLeft(y)
          .ticks(10)
          .tickFormat((d) => `${d}%`)
      )
      .attr("color", "#333")
      .style("font-size", "12px");

    svg
      .append("text")
      .attr("text-anchor", "middle")
      .attr("x", width / 2)
      .attr("y", height + margin.bottom - 20)
      .text("Use Rate (%)")
      .attr("fill", "#333")
      .style("font-size", "14px")
      .style("font-weight", "bold");

    svg
      .append("text")
      .attr("text-anchor", "middle")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2)
      .attr("y", -margin.left + 20)
      .text("Win Rate (%)")
      .attr("fill", "#333")
      .style("font-size", "14px")
      .style("font-weight", "bold");

    svg
      .append("g")
      .attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x).ticks(10).tickSize(-height).tickFormat(""))
      .style("stroke-dasharray", "3,3")
      .style("opacity", 0.2);

    svg
      .append("g")
      .attr("class", "grid")
      .call(d3.axisLeft(y).ticks(10).tickSize(-width).tickFormat(""))
      .style("stroke-dasharray", "3,3")
      .style("opacity", 0.2);
  }, [sortedData, topN, selectedArenas, arenaNameMap, selectedCardsForComparison, selectedCardsForDeckAnalysis]);

  const handleArenaSelect = (arena) => {
    setSelectedArenas((prev) =>
      prev.includes(arena) ? prev.filter((a) => a !== arena) : [...prev, arena]
    );
  };

  const selectAllArenas = () => {
    setSelectedArenas(availableArenas);
  };

  const clearArenaSelection = () => {
    setSelectedArenas([]);
  };

  const openDetailModal = (card) => {
    setSelectedCard(card);
  };

  const closeDetailModal = () => {
    setSelectedCard(null);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        closeDetailModal();
      }
    };

    if (selectedCard) {
      document.addEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "auto";
    };
  }, [selectedCard]);

  const loading = cardLoading || arenaLoading;
  const error = cardError || arenaError;

  if (loading)
    return <div className="text-gray-700 p-4">Loading card data...</div>;
  if (error) return <div className="text-red-600 p-4">Error: {error}</div>;
  if (!cardData.length)
    return <div className="text-gray-700 p-4">No card data available.</div>;

  return (
    <div className="bg-white rounded-lg p-6 shadow-lg border border-gray-200">
        <div className="flex items-center justify-between">
         
          {selectedCardsForDeckAnalysis.length > 0 && (
            <button
              onClick={navigateToDecksWithCards}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium flex items-center gap-2"
            >
              <GitCompare size={16} />
              Analyze {selectedCardsForDeckAnalysis.length} Selected Cards
            </button>
          )}
      </div>

      {selectedCardsForComparison.length > 0 && (
        <div className="mb-6 p-4 bg-blue-50 rounded-lg border-2 border-blue-500">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-bold text-blue-800">
              Card Comparison Selection
            </h3>
            <div className="flex gap-2">
              {selectedCardsForComparison.length === 2 && (
                <button
                  onClick={navigateToComparison}
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors font-medium"
                >
                  Compare Selected Cards →
                </button>
              )}
              <button
                onClick={clearComparisonSelection}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors font-medium"
              >
                Clear Selection
              </button>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-3">
            {selectedCardsForComparison.map((card, index) => (
              <div key={card.card} className="flex items-center gap-2 bg-white px-3 py-2 rounded-md border border-blue-300">
                <span className="font-medium text-blue-700">
                  {index === 0 ? "Card 1:" : "Card 2:"}
                </span>
                <span className="font-bold">{card.card}</span>
                <button
                  onClick={() => handleCardComparisonSelect(card)}
                  className="text-red-500 hover:text-red-700 ml-2"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          
          {selectedCardsForComparison.length === 1 && (
            <p className="text-blue-600 text-sm mt-2">
              Select one more card to enable comparison
            </p>
          )}
          {selectedCardsForComparison.length === 2 && (
            <p className="text-green-600 text-sm mt-2">
              Ready to compare! Click "Compare Selected Cards" to view detailed comparison.
            </p>
          )}
        </div>
      )}

      {selectedCardsForDeckAnalysis.length > 0 && (
        <div className="mb-6 p-4 bg-purple-50 rounded-lg border-2 border-purple-500">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-bold text-purple-800">
              Deck Analysis Selection ({selectedCardsForDeckAnalysis.length}/8)
            </h3>
            <div className="flex gap-2">
              <button
                onClick={navigateToDecksWithCards}
                className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors font-medium flex items-center gap-2"
              >
                <GitCompare size={16} />
                Analyze Decks with Selected Cards →
              </button>
              <button
                onClick={clearDeckAnalysisSelection}
                className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition-colors font-medium"
              >
                Clear Selection
              </button>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-3">
            {selectedCardsForDeckAnalysis.map((card, index) => (
              <div key={card.card} className="flex items-center gap-2 bg-white px-3 py-2 rounded-md border border-purple-300">
                <img 
                  src={card.card_image} 
                  alt={card.card}
                  className="w-8 h-10 rounded"
                />
                <span className="font-medium text-purple-700">{card.card}</span>
                <button
                  onClick={() => handleCardSelectForDeckAnalysis(card)}
                  className="text-red-500 hover:text-red-700 ml-2"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          
          <p className="text-purple-600 text-sm mt-2">
            Select up to 8 cards to find decks that contain all of them
          </p>
        </div>
      )}

      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">
          Card Usage & Win Rates
          {selectedArenas.length > 0 &&
            ` - ${selectedArenas.length} Arena${
              selectedArenas.length > 1 ? "s" : ""
            } Selected`}
        </h1>

        {filteredData.length > 0 && (
          <select
            value={topN}
            onChange={(e) => setTopN(Number(e.target.value))}
            className="bg-white text-gray-800 px-3 py-2 rounded border border-gray-300 shadow-sm"
          >
            <option value={10}>Top 10</option>
            <option value={20}>Top 20</option>
            <option value={30}>Top 30</option>
            <option value={50}>Top 50</option>
            <option value={filteredData.length}>
              All Cards ({filteredData.length})
            </option>
          </select>
        )}
      </div>

      <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-gray-800 font-semibold mb-3">
            Select Arenas to Display:
          </h3>
          <div className="flex gap-2">
            <button
              onClick={selectAllArenas}
              className="px-4 py-2 rounded text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              Select All Arenas
            </button>
            <button
              onClick={clearArenaSelection}
              className="px-4 py-2 rounded text-sm font-medium bg-red-500 text-white hover:bg-red-600 transition-colors"
            >
              Clear Selection
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {availableArenas.slice(0, 15).map((arena) => (
            <button
              key={arena}
              onClick={() => handleArenaSelect(arena)}
              className={`px-2.5 py-2 rounded text-sm font-medium transition-colors ${
                selectedArenas.includes(arena)
                  ? "bg-blue-500 text-white hover:bg-blue-600"
                  : "bg-gray-200 text-gray-700 hover:bg-gray-300"
              }`}
            >
              {arenaNameMap[arena]}
            </button>
          ))}
        </div>

        {selectedArenas.length === 0 && (
          <p className="text-blue-600 text-sm mt-2">
            Showing data across all arenas. Select specific arenas to filter.
          </p>
        )}
        {selectedArenas.length > 0 && (
          <p className="text-green-600 text-sm mt-2">
            Showing data for {selectedArenas.length} selected arena
            {selectedArenas.length > 1 ? "s" : ""}. Usage rates are weighted
            averages based on deck counts in each arena.
          </p>
        )}
      </div>

      {topN < filteredData.length && (
        <div className="mb-6 p-4 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
          <div className="flex items-center justify-center">
            <span className="text-xl font-bold text-blue-800">
              📊 Showing Top {topN} Cards by{" "}
              <span className="text-blue-900 underline decoration-2">
                {getSortKeyDisplayName(sortConfig.key)} 
              </span>{" "}
              ({sortConfig.direction === "desc" ? "Highest First" : "Lowest First"})
            </span>
          </div>
          <p className="text-center text-blue-600 text-sm mt-2">
            These are the {topN} cards with the {sortConfig.direction === "desc" ? "highest" : "lowest"} {getSortKeyDisplayName(sortConfig.key).toLowerCase()}
          </p>
        </div>
      )}

      <div className="flex justify-center">
        <svg ref={scatterRef}></svg>
      </div>

      {filteredData.length > 0 && (
        <div className="mt-6" ref={tableRef}>
          <div className="mb-4 flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-800">Card Details</h2>
            <div className="text-sm text-gray-600">
              {topN < filteredData.length ? (
                <span>
                  Showing Top {topN} cards by{' '}
                  <span className="font-semibold text-blue-600">
                    {getSortKeyDisplayName(sortConfig.key)} {sortConfig.direction === "asc" ? "(Low to High)" : "(High to Low)"}
                  </span>
                </span>
              ) : (
                <span>
                  Showing all {sortedData.length} cards
                  {sortConfig.key && (
                    <span className="ml-2">
                      (Sorted by {getSortKeyDisplayName(sortConfig.key)} {sortConfig.direction === "asc" ? "↑" : "↓"})
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="table-auto w-full text-gray-800 border border-gray-300">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-2 border border-gray-300 w-16">Image</th>
                  <th className="px-4 py-2 border border-gray-300 cursor-pointer hover:bg-gray-200 transition-colors" onClick={() => handleSort("card")}>
                    <div className="flex items-center justify-between">
                      <span>Card</span>
                      <span className="text-xs">{getSortIndicator("card")}</span>
                    </div>
                  </th>
                  <th className="px-4 py-2 border border-gray-300 cursor-pointer hover:bg-gray-200 transition-colors" onClick={() => handleSort("usage_rate")}>
                    <div className="flex items-center justify-between">
                      <span>Use Rate (%)</span>
                      <span className="text-xs">{getSortIndicator("usage_rate")}</span>
                    </div>
                  </th>
                  <th className="px-4 py-2 border border-gray-300 cursor-pointer hover:bg-gray-200 transition-colors" onClick={() => handleSort("win_rate")}>
                    <div className="flex items-center justify-between">
                      <span>Win Rate (%)</span>
                      <span className="text-xs">{getSortIndicator("win_rate")}</span>
                    </div>
                  </th>
                  {selectedArenas.length > 0 && (
                    <th className="px-4 py-2 border border-gray-300 cursor-pointer hover:bg-gray-200 transition-colors" onClick={() => handleSort("total_usage")}>
                      <div className="flex items-center justify-between">
                        <span>Total Usage</span>
                        <span className="text-xs">{getSortIndicator("total_usage")}</span>
                      </div>
                    </th>
                  )}
                  <th className="px-4 py-2 border border-gray-300">Detail</th>
                  <th className="px-4 py-2 border border-gray-300">Compare</th>
                  <th className="px-4 py-2 border border-gray-300">Analyze Decks</th>
                </tr>
              </thead>
              <tbody>
                {sortedData.map((card, index) => (
                  <tr 
                    key={card.card || index} 
                    id={`card-row-${card.card}`}
                    className={`hover:bg-gray-50 cursor-pointer ${
                      isCardSelectedForComparison(card) ? 'bg-red-50 border-l-4 border-l-red-500' : ''
                    } ${
                      isCardSelectedForDeckAnalysis(card) ? 'bg-purple-50 border-l-4 border-l-purple-500' : ''
                    }`}
                    onClick={(e) => {
                      if (e.target.tagName === 'BUTTON' || e.target.closest('button')) {
                        return;
                      }
                      scrollToChartAndHighlight(card);
                    }}
                  >
                    <td className="border border-gray-300 px-2 py-2">
                      {card.card_image && (
                        <img
                          src={card.card_image}
                          alt={card.card}
                          className="w-12 h-12 object-contain mx-auto"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      )}
                    </td>
                    <td className="border border-gray-300 px-4 py-2 font-medium text-center">
                      {card.card}
                    </td>
                    <td className="border border-gray-300 px-4 py-2 text-center">
                      {card.usage_rate}
                    </td>
                    <td className="border border-gray-300 px-4 py-2 text-center">
                      {card.win_rate}
                    </td>
                    {selectedArenas.length > 0 && (
                      <td className="border border-gray-300 px-4 py-2 text-sm text-center">
                        {card.total_usage?.toLocaleString() || "N/A"}
                      </td>
                    )}
                    <td className="border border-gray-300 px-4 py-2 text-center">
                      <button
                        onClick={() => openDetailModal(card)}
                        className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded shadow transition-colors"
                      >
                        Details
                      </button>
                    </td>
                    <td className="border border-gray-300 px-4 py-2 text-center">
                      <button
                        onClick={() => handleCardComparisonSelect(card)}
                        className={`px-3 py-1 rounded shadow transition-colors ${
                          isCardSelectedForComparison(card)
                            ? 'bg-red-600 text-white hover:bg-red-700'
                            : 'bg-blue-500 text-white hover:bg-blue-600'
                        }`}
                      >
                        {isCardSelectedForComparison(card) ? 'Selected ✓' : 'Compare'}
                      </button>
                    </td>
                    <td className="border border-gray-300 px-4 py-2 text-center">
                      <button
                        onClick={() => handleCardSelectForDeckAnalysis(card)}
                        className={`px-3 py-1 rounded shadow transition-colors ${
                          isCardSelectedForDeckAnalysis(card)
                            ? 'bg-purple-600 text-white hover:bg-purple-700'
                            : 'bg-indigo-500 text-white hover:bg-indigo-600'
                        }`}
                        disabled={selectedCardsForDeckAnalysis.length >= 8 && !isCardSelectedForDeckAnalysis(card)}
                      >
                        {isCardSelectedForDeckAnalysis(card) ? 'Selected ✓' : 'Add to Deck Analysis'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedCard && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
          <div
            ref={modalRef}
            className="bg-white rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto relative shadow-xl"
          >
            <div className="p-6">
              <button
                onClick={closeDetailModal}
                className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-1 rounded-full transition-colors"
              >
                ✕
              </button>
              <div className="flex items-center mb-4">
                {selectedCard.card_image && (
                  <img
                    src={selectedCard.card_image}
                    alt={selectedCard.card}
                    className="w-16 h-16 object-contain mr-4"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                )}
                <h2 className="text-xl font-bold text-gray-800">
                  {selectedCard.card}
                  {selectedArenas.length > 0 &&
                    ` - ${selectedArenas.length} Arena${
                      selectedArenas.length > 1 ? "s" : ""
                    }`}
                </h2>
              </div>

              <div className="mb-4 p-3 bg-blue-50 rounded border border-blue-200">
                <p className="text-sm text-blue-800">
                  <strong>Calculation Method:</strong>
                  <br />
                  Usage Rate: Weighted average based on deck counts in each
                  arena
                  <br />
                  Win Rate: Total wins / Total usage across all selected arenas
                  <br />
                  Total Usage: {selectedCard.total_usage?.toLocaleString()}{" "}
                  decks across {selectedCard.arena_count} arenas
                  <br />
                  Total Decks:{" "}
                  {selectedCard.total_decks_selected?.toLocaleString()} decks in
                  selected arenas
                </p>
              </div>

              <BarChart card={selectedCard} />

              {selectedArenas.length > 0 && selectedCard.arena_data && (
                <div className="mt-4">
                  <h3 className="text-lg font-semibold mb-2">
                    Arena Breakdown:
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="table-auto w-full text-sm border border-gray-300">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="px-3 py-1 border border-gray-300">Arena</th>
                          <th className="px-3 py-1 border border-gray-300">Usage</th>
                          <th className="px-3 py-1 border border-gray-300">Wins</th>
                          <th className="px-3 py-1 border border-gray-300">Usage Rate</th>
                          <th className="px-3 py-1 border border-gray-300">Win Rate</th>
                          <th className="px-3 py-1 border border-gray-300">Total Decks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedCard.arena_data.map((arena, idx) => (
                          <tr key={idx} className="hover:bg-gray-50">
                            <td className="px-3 py-1 border border-gray-300">
                              {arenaNameMap[arena.arena]}
                            </td>
                            <td className="px-3 py-1 border border-gray-300">
                              {arena.usage?.toLocaleString()}
                            </td>
                            <td className="px-3 py-1 border border-gray-300">
                              {arena.wins?.toLocaleString()}
                            </td>
                            <td className="px-3 py-1 border border-gray-300">
                              {arena.usage_rate?.toFixed(2)}%
                            </td>
                            <td className="px-3 py-1 border border-gray-300">
                              {arena.win_rate?.toFixed(2)}%
                            </td>
                            <td className="px-3 py-1 border border-gray-300">
                              {arena.arena_decks?.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BarChart({ card }) {
  const ref = useRef();

  useEffect(() => {
    if (!card) return;

    d3.select(ref.current).selectAll("*").remove();

    const data = [
      { label: "Use Rate", value: card.usage_rate },
      { label: "Win Rate", value: card.win_rate },
    ];

    const margin = { top: 40, right: 20, bottom: 50, left: 80 };
    const width = 500 - margin.left - margin.right;
    const height = 300 - margin.top - margin.bottom;

    const svg = d3
      .select(ref.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3
      .scaleBand()
      .domain(data.map((d) => d.label))
      .range([0, width])
      .padding(0.3);
    const y = d3
      .scaleLinear()
      .domain([0, d3.max(data, (d) => d.value) * 1.1])
      .range([height, 0])
      .nice();

    svg
      .append("g")
      .selectAll("rect")
      .data(data)
      .join("rect")
      .attr("x", (d) => x(d.label))
      .attr("y", (d) => y(d.value))
      .attr("width", x.bandwidth())
      .attr("height", (d) => height - y(d.value))
      .attr("fill", "steelblue")
      .attr("stroke", "#333")
      .attr("stroke-width", 1);

    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .attr("color", "#333")
      .style("font-size", "12px");

    svg
      .append("g")
      .call(d3.axisLeft(y).tickFormat((d) => `${d}%`))
      .attr("color", "#333")
      .style("font-size", "12px");

    svg
      .append("g")
      .selectAll("text")
      .data(data)
      .join("text")
      .attr("x", (d) => x(d.label) + x.bandwidth() / 2)
      .attr("y", (d) => y(d.value) - 8)
      .attr("text-anchor", "middle")
      .text((d) => `${d.value}%`)
      .attr("fill", "#333")
      .style("font-weight", "bold")
      .style("font-size", "12px");

    svg
      .append("text")
      .attr("text-anchor", "middle")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2)
      .attr("y", -margin.left + 15)
      .text("Rate (%)")
      .attr("fill", "#333")
      .style("font-size", "12px")
      .style("font-weight", "bold");
  }, [card]);

  return (
    <div className="flex justify-center">
      <svg ref={ref}></svg>
    </div>
  );
}