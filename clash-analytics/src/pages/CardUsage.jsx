// clash-analytics/src/pages/CardUsage.jsx
import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";

export default function CardUsage() {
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
  const [topN, setTopN] = useState(0);
  const [selectedCard, setSelectedCard] = useState(null);
  const [selectedArenas, setSelectedArenas] = useState([]);
  const [availableArenas, setAvailableArenas] = useState([]);
  const [sortConfig, setSortConfig] = useState({
    key: "usage_rate",
    direction: "desc",
  });

  // Debug data structure
  useEffect(() => {
    if (arenaCardData.length > 0) {
      console.log("Arena card data sample:", arenaCardData[0]);
      console.log("Available fields:", Object.keys(arenaCardData[0]));

      // Check Knight data specifically
      const knightData = arenaCardData.filter(
        (item) => item.card_name === "Knight" || item.card === "Knight"
      );
      console.log("Knight arena data:", knightData);
    }
  }, [arenaCardData]);

  // Create arena name mapping like in CrownsArena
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

  // Set available arenas when arena card data loads
  useEffect(() => {
    if (arenaCardData.length > 0) {
      const arenas = [...new Set(arenaCardData.map((item) => item.arena))].sort(
        (a, b) => a - b
      );
      setAvailableArenas(arenas);
    }
  }, [arenaCardData]);

  // Set topN to show all cards when data loads
  useEffect(() => {
    if (cardData.length > 0 && topN === 0) {
      setTopN(cardData.length);
    }
  }, [cardData, topN]);

  // CORRECTED: Get filtered data based on arena selection
  const getFilteredData = () => {
    if (selectedArenas.length === 0) {
      return cardData;
    } else {
      // Calculate weighted average based on total decks in each arena
      const cardMap = new Map();

      // First, get total decks for selected arenas and calculate weights
      let totalDecksSelected = 0;
      const arenaWeights = {};

      selectedArenas.forEach((arena) => {
        const arenaItems = arenaCardData.filter((item) => item.arena === arena);
        if (arenaItems.length > 0) {
          // Get total_decks from the first item (same for all cards in same arena)
          const arenaDecks = arenaItems[0].total_decks;
          arenaWeights[arena] = arenaDecks;
          totalDecksSelected += arenaDecks;
        }
      });

      console.log("Total decks selected:", totalDecksSelected);
      console.log("Arena weights:", arenaWeights);

      // Now calculate weighted usage rates and overall stats
      arenaCardData.forEach((item) => {
        if (selectedArenas.includes(item.arena)) {
          const cardKey = item.card_name || item.card;
          if (!cardMap.has(cardKey)) {
            cardMap.set(cardKey, {
              card: cardKey,
              card_image: item.card_image, // Include card image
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

          // Add weighted contribution to usage rate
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

      // Calculate final rates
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

      // Debug Knight calculation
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

  // Sort data based on current sort configuration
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

  // Handle sort click
  const handleSort = (key) => {
    setSortConfig((prevConfig) => ({
      key,
      direction:
        prevConfig.key === key && prevConfig.direction === "asc"
          ? "desc"
          : "asc",
    }));
  };

  // Get sort indicator
  const getSortIndicator = (key) => {
    if (sortConfig.key !== key) return "↕️";
    return sortConfig.direction === "asc" ? "↑" : "↓";
  };

  useEffect(() => {
    if (!sortedData.length || topN === 0) return;

    // Scatter plot data - inverted axes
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

    // INVERTED: Use Rate on X-axis, Win Rate on Y-axis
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

    // Color based on arena selection
    const getColor = () =>
      selectedArenas.length === 0 ? "steelblue" : "orange";

    // Add circles for each card - inverted coordinates
    svg
      .append("g")
      .selectAll("circle")
      .data(sortedData)
      .join("circle")
      .attr("cx", (d) => x(d.usage_rate)) // Use Rate on X
      .attr("cy", (d) => y(d.win_rate)) // Win Rate on Y
      .attr("r", 6)
      .attr("fill", getColor())
      .attr("stroke", "#333")
      .attr("stroke-width", 1)
      .style("opacity", 0.7)
      .on("mouseover", function (event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr("r", 8)
          .style("opacity", 1);
      })
      .on("mouseout", function (event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr("r", 6)
          .style("opacity", 0.7);
      })
      .append("title")
      .text((d) => {
        const baseText = `${d.card}\nUse Rate: ${d.usage_rate}%\nWin Rate: ${d.win_rate}%`;
        if (selectedArenas.length > 0) {
          return `${baseText}\nTotal Usage: ${d.total_usage?.toLocaleString()} decks`;
        }
        return baseText;
      });

    // X-axis (Use Rate)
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

    // Y-axis (Win Rate)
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

    // X-axis label (Use Rate)
    svg
      .append("text")
      .attr("text-anchor", "middle")
      .attr("x", width / 2)
      .attr("y", height + margin.bottom - 20)
      .text("Use Rate (%)")
      .attr("fill", "#333")
      .style("font-size", "14px")
      .style("font-weight", "bold");

    // Y-axis label (Win Rate)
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

    // Add grid lines for better readability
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
  }, [sortedData, topN, selectedArenas, arenaNameMap]);

  // Arena selection handler - same as CrownsArena
  const handleArenaSelect = (arena) => {
    setSelectedArenas((prev) =>
      prev.includes(arena) ? prev.filter((a) => a !== arena) : [...prev, arena]
    );
  };

  // NEW: Select all arenas
  const selectAllArenas = () => {
    setSelectedArenas(availableArenas);
  };

  // NEW: Clear arena selection
  const clearArenaSelection = () => {
    setSelectedArenas([]);
  };

  const openDetailModal = (card) => {
    setSelectedCard(card);
  };

  const closeDetailModal = () => {
    setSelectedCard(null);
  };

  // NEW: Close modal when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        closeDetailModal();
      }
    };

    if (selectedCard) {
      document.addEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "hidden"; // Prevent background scrolling
    } else {
      document.body.style.overflow = "auto"; // Restore scrolling
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.body.style.overflow = "auto"; // Cleanup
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
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">
          Card Usage & Win Rates
          {selectedArenas.length > 0 &&
            ` - ${selectedArenas.length} Arena${
              selectedArenas.length > 1 ? "s" : ""
            } Selected`}
        </h1>

        {/* Top N Filter */}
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

      {/* Arena Selection */}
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

      <div className="flex justify-center">
        <svg ref={scatterRef}></svg>
      </div>

      {filteredData.length > 0 && (
        <div className="mt-6">
          <div className="mb-4 flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-800">Card Details</h2>
            <div className="text-sm text-gray-600">
              Showing {sortedData.length} of {filteredData.length} cards
              {sortConfig.key && (
                <span className="ml-2">
                  (Sorted by {sortConfig.key.replace("_", " ")}{" "}
                  {sortConfig.direction === "asc" ? "↑" : "↓"})
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="table-auto w-full text-gray-800 border border-gray-300">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-4 py-2 border border-gray-300 w-16">
                    Image
                  </th>
                  <th
                    className="px-4 py-2 border border-gray-300 cursor-pointer hover:bg-gray-200 transition-colors"
                    onClick={() => handleSort("card")}
                  >
                    <div className="flex items-center justify-between">
                      <span>Card</span>
                      <span className="text-xs">
                        {getSortIndicator("card")}
                      </span>
                    </div>
                  </th>
                  <th
                    className="px-4 py-2 border border-gray-300 cursor-pointer hover:bg-gray-200 transition-colors"
                    onClick={() => handleSort("usage_rate")}
                  >
                    <div className="flex items-center justify-between">
                      <span>Use Rate (%)</span>
                      <span className="text-xs">
                        {getSortIndicator("usage_rate")}
                      </span>
                    </div>
                  </th>
                  <th
                    className="px-4 py-2 border border-gray-300 cursor-pointer hover:bg-gray-200 transition-colors"
                    onClick={() => handleSort("win_rate")}
                  >
                    <div className="flex items-center justify-between">
                      <span>Win Rate (%)</span>
                      <span className="text-xs">
                        {getSortIndicator("win_rate")}
                      </span>
                    </div>
                  </th>
                  {selectedArenas.length > 0 && (
                    <th
                      className="px-4 py-2 border border-gray-300 cursor-pointer hover:bg-gray-200 transition-colors"
                      onClick={() => handleSort("total_usage")}
                    >
                      <div className="flex items-center justify-between">
                        <span>Total Usage</span>
                        <span className="text-xs">
                          {getSortIndicator("total_usage")}
                        </span>
                      </div>
                    </th>
                  )}
                  <th className="px-4 py-2 border border-gray-300">Detail</th>
                </tr>
              </thead>
              <tbody>
                {sortedData.map((card, index) => (
                  <tr key={card.card || index} className="hover:bg-gray-50">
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
                          <th className="px-3 py-1 border border-gray-300">
                            Arena
                          </th>
                          <th className="px-3 py-1 border border-gray-300">
                            Usage
                          </th>
                          <th className="px-3 py-1 border border-gray-300">
                            Wins
                          </th>
                          <th className="px-3 py-1 border border-gray-300">
                            Usage Rate
                          </th>
                          <th className="px-3 py-1 border border-gray-300">
                            Win Rate
                          </th>
                          <th className="px-3 py-1 border border-gray-300">
                            Total Decks
                          </th>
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

    // Add bars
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

    // Add x-axis
    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .attr("color", "#333")
      .style("font-size", "12px");

    // Add y-axis
    svg
      .append("g")
      .call(d3.axisLeft(y).tickFormat((d) => `${d}%`))
      .attr("color", "#333")
      .style("font-size", "12px");

    // Add value labels on top of bars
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

    // Add y-axis label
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
