import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";

export default function ArenaStats() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data, loading, error } = useClashData("arenaStats");
  const svgRef = useRef();
  const [viewMode, setViewMode] = useState("duration");
  const [selectedArenas, setSelectedArenas] = useState([]);
  const [allArenas, setAllArenas] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [arenaNameMap, setArenaNameMap] = useState({});
  const [showArena14Message, setShowArena14Message] = useState(false);

  useEffect(() => {
    if (!data || !data.length) return;

    const parsedData = data.map((d) => ({
      ...d,
      avg_duration: +d.avg_duration,
      matches: +d.matches,
      arena: d.arena,
    }));

    const uniqueArenas = [...new Set(parsedData.map((d) => d.arena))].sort(
      (a, b) => a - b
    );

    const nameMapping = {};
    const sequentialArenas = uniqueArenas.map((arenaId, index) => {
      const sequentialName = `Arena ${index + 1}`;
      nameMapping[arenaId] = sequentialName;
      return sequentialName;
    });

    setArenaNameMap(nameMapping);
    setAllArenas(sequentialArenas);

    const arenaFromUrl = searchParams.get("arena");

    if (arenaFromUrl && sequentialArenas.includes(arenaFromUrl)) {
      setSelectedArenas([arenaFromUrl]);
      setShowFilters(true);
      setShowArena14Message(false);
    } else if (selectedArenas.length === 0) {
      const arenasWithout14 = sequentialArenas.filter(
        (arena) => arena !== "Arena 14"
      );
      setSelectedArenas(arenasWithout14);

      if (sequentialArenas.includes("Arena 14")) {
        setShowArena14Message(true);
      }
    }
  }, [data, searchParams]);

  const handleBarClick = (arenaName) => {
    navigate(`/crowns-arena?arena=${encodeURIComponent(arenaName)}`);
  };

  useEffect(() => {
    if (
      !data ||
      !data.length ||
      selectedArenas.length === 0 ||
      Object.keys(arenaNameMap).length === 0
    ) {
      d3.select(svgRef.current).selectAll("*").remove();

      if (selectedArenas.length === 0 && data && data.length) {
        const svg = d3
          .select(svgRef.current)
          .attr("width", 1000)
          .attr("height", 600);
        svg
          .append("text")
          .attr("x", 500)
          .attr("y", 300)
          .attr("text-anchor", "middle")
          .style("font-size", "16px")
          .style("fill", "#6b7280")
          .text("Please select at least one arena to display data");
      }
      return;
    }

    d3.select(svgRef.current).selectAll("*").remove();

    const parsedData = data.map((d) => ({
      ...d,
      avg_duration: +d.avg_duration,
      matches: +d.matches,
      arena: d.arena,
    }));

    const reverseNameMap = {};
    Object.keys(arenaNameMap).forEach((originalId) => {
      reverseNameMap[arenaNameMap[originalId]] = originalId;
    });

    const filteredData = parsedData.filter((d) =>
      selectedArenas.includes(arenaNameMap[d.arena])
    );

    const arenaMap = filteredData.reduce((acc, d) => {
      const arenaName = arenaNameMap[d.arena];
      if (!acc[arenaName]) acc[arenaName] = { totalDuration: 0, matches: 0 };
      acc[arenaName].totalDuration += (d.avg_duration || 0) * (d.matches || 0);
      acc[arenaName].matches += d.matches || 0;
      return acc;
    }, {});

    const chartData = Object.entries(arenaMap).map(([arenaName, vals]) => ({
      arena: arenaName,
      arenaOriginal: reverseNameMap[arenaName],
      avgDuration: vals.matches ? vals.totalDuration / vals.matches : 0,
      matches: vals.matches,
    }));

    chartData.sort((a, b) => {
      const aNum = parseInt(a.arena.replace("Arena ", ""));
      const bNum = parseInt(b.arena.replace("Arena ", ""));
      return aNum - bNum;
    });

    if (chartData.length === 0) {
      const svg = d3.select(svgRef.current);
      svg
        .append("text")
        .attr("x", 500)
        .attr("y", 300)
        .attr("text-anchor", "middle")
        .style("font-size", "16px")
        .style("fill", "#6b7280")
        .text("No data available for selected arenas");
      return;
    }

    const margin = { top: 80, right: 40, bottom: 120, left: 100 };
    const width = 1000 - margin.left - margin.right;
    const height = 600 - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const dataValues = chartData.map((d) =>
      viewMode === "duration" ? d.avgDuration : d.matches
    );

    const x = d3
      .scaleBand()
      .domain(chartData.map((d) => d.arena))
      .range([0, width])
      .padding(0.4);

    const y = d3
      .scaleLinear()
      .domain([0, d3.max(dataValues) * 1.15])
      .nice()
      .range([height, 0]);

    const color =
      viewMode === "duration"
        ? d3
            .scaleLinear()
            .domain([0, d3.max(dataValues)])
            .range(["#10B981", "#EF4444", "#7C3AED"])
        : d3
            .scaleLinear()
            .domain([0, d3.max(dataValues)])
            .range(["#3B82F6", "#8B5CF6", "#EC4899"]);

    svg
      .append("g")
      .attr("class", "grid")
      .call(d3.axisLeft(y).tickSize(-width).tickFormat(""))
      .style("stroke", "#e5e7eb")
      .style("stroke-dasharray", "2,2")
      .style("opacity", 0.7);

    svg
      .selectAll(".bar")
      .data(chartData)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", (d) => x(d.arena))
      .attr("y", (d) => y(viewMode === "duration" ? d.avgDuration : d.matches))
      .attr("width", x.bandwidth())
      .attr(
        "height",
        (d) => height - y(viewMode === "duration" ? d.avgDuration : d.matches)
      )
      .attr("fill", (d) =>
        color(viewMode === "duration" ? d.avgDuration : d.matches)
      )
      .attr("rx", 6)
      .attr("ry", 6)
      .style("cursor", "pointer")
      .style("transition", "all 0.2s ease")
      .on("mouseover", function (event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr(
            "fill",
            d3
              .color(color(viewMode === "duration" ? d.avgDuration : d.matches))
              .brighter(0.3)
          )
          .attr("y", y(viewMode === "duration" ? d.avgDuration : d.matches) - 5)
          .attr(
            "height",
            height - y(viewMode === "duration" ? d.avgDuration : d.matches) + 5
          )
          .style("filter", "drop-shadow(0 0 6px rgba(0,0,0,0.3))");

        const tooltip = d3.select("#arena-tooltip");
        tooltip
          .style("opacity", 1)
          .html(
            `
            <div class="font-semibold">${d.arena}</div>
            <div>Avg Duration: <span class="font-medium">${Math.floor(
              d.avgDuration / 60
            )}m ${Math.round(d.avgDuration % 60)}s</span></div>
            <div>Matches: <span class="font-medium">${d.matches.toLocaleString()}</span></div>
            <div class="text-xs text-blue-400 mt-1">Click to view crown statistics →</div>
          `
          )
          .style("left", event.pageX + 10 + "px")
          .style("top", event.pageY - 10 + "px");
      })
      .on("mouseout", function (event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr(
            "fill",
            color(viewMode === "duration" ? d.avgDuration : d.matches)
          )
          .attr("y", y(viewMode === "duration" ? d.avgDuration : d.matches))
          .attr(
            "height",
            height - y(viewMode === "duration" ? d.avgDuration : d.matches)
          )
          .style("filter", "none");

        d3.select("#arena-tooltip").style("opacity", 0);
      })
      .on("click", function (event, d) {
        handleBarClick(d.arena);
      });

    svg
      .selectAll(".value-label")
      .data(chartData)
      .enter()
      .append("text")
      .attr("class", "value-label")
      .text((d) => {
        if (viewMode === "duration") {
          return `${Math.round(d.avgDuration)}s`;
        } else {
          if (d.matches >= 1000000) {
            return `${(d.matches / 1000000).toFixed(1)}M`;
          } else if (d.matches >= 1000) {
            return `${(d.matches / 1000).toFixed(1)}K`;
          } else {
            return d.matches.toLocaleString();
          }
        }
      })
      .attr("x", (d) => x(d.arena) + x.bandwidth() / 2)
      .attr("y", (d) => {
        const value = viewMode === "duration" ? d.avgDuration : d.matches;
        const yPos = y(value);

        if (value < d3.max(dataValues) * 0.1) {
          return yPos - 15;
        } else {
          return Math.min(yPos + 20, height - 8);
        }
      })
      .attr("text-anchor", "middle")
      .style("font-size", "11px")
      .style("font-weight", "bold")
      .style("fill", (d) => {
        const value = viewMode === "duration" ? d.avgDuration : d.matches;
        return value > d3.max(dataValues) * 0.7 ? "white" : "#1f2937";
      })
      .style("pointer-events", "none")
      .style("text-shadow", (d) => {
        const value = viewMode === "duration" ? d.avgDuration : d.matches;
        return value > d3.max(dataValues) * 0.7
          ? "1px 1px 2px rgba(0,0,0,0.5)"
          : "none";
      });

    svg
      .append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .selectAll("text")
      .attr("transform", "rotate(-45)")
      .style("text-anchor", "end")
      .style("font-size", "11px")
      .style("font-weight", "500")
      .attr("dx", "-0.8em")
      .attr("dy", "0.15em");

    const yAxis =
      viewMode === "duration"
        ? d3
            .axisLeft(y)
            .ticks(8)
            .tickFormat((d) => `${d}s`)
        : d3
            .axisLeft(y)
            .ticks(6)
            .tickFormat((d) => {
              if (d >= 1000000) return `${(d / 1000000).toFixed(1)}M`;
              if (d >= 1000) return `${(d / 1000).toFixed(0)}K`;
              return d3.format(",")(d);
            });

    svg
      .append("g")
      .call(yAxis)
      .style("font-size", "11px")
      .style("font-weight", "500");

    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -60)
      .attr("x", -height / 2)
      .attr("text-anchor", "middle")
      .style("fill", "#374151")
      .style("font-size", "13px")
      .style("font-weight", "600")
      .text(
        viewMode === "duration"
          ? "Average Duration (seconds)"
          : "Number of Matches"
      );

    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", height + 80)
      .attr("text-anchor", "middle")
      .style("fill", "#374151")
      .style("font-size", "13px")
      .style("font-weight", "600")
      .text("Arena Levels");

    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", -30)
      .attr("text-anchor", "middle")
      .style("font-size", "20px")
      .style("font-weight", "bold")
      .style("fill", "#111827")
      .text(
        viewMode === "duration"
          ? "Average Game Duration by Arena"
          : "Number of Games by Arena"
      );

    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", -10)
      .attr("text-anchor", "middle")
      .style("font-size", "12px")
      .style("fill", "#6b7280")
      .text(
        viewMode === "duration"
          ? "Longer durations may indicate more competitive matches"
          : `Showing ${selectedArenas.length} of ${allArenas.length} arenas`
      );

    const legendWidth = 200;
    const legendHeight = 20;
    const legend = svg
      .append("g")
      .attr("transform", `translate(${width - legendWidth - 20}, -60)`);

    const legendScale = d3
      .scaleLinear()
      .domain([0, d3.max(dataValues)])
      .range([0, legendWidth]);

    const legendAxis = d3
      .axisBottom(legendScale)
      .ticks(5)
      .tickFormat((d) => {
        if (viewMode === "duration") {
          return `${Math.round(d)}s`;
        } else {
          if (d >= 1000000) return `${(d / 1000000).toFixed(1)}M`;
          if (d >= 1000) return `${(d / 1000).toFixed(0)}K`;
          return d3.format(",")(d);
        }
      });

    legend
      .append("defs")
      .append("linearGradient")
      .attr("id", "legend-gradient")
      .selectAll("stop")
      .data(
        color.range().map((d, i, arr) => ({
          offset: `${(i / (arr.length - 1)) * 100}%`,
          color: d,
        }))
      )
      .enter()
      .append("stop")
      .attr("offset", (d) => d.offset)
      .attr("stop-color", (d) => d.color);

    legend
      .append("rect")
      .attr("width", legendWidth)
      .attr("height", legendHeight)
      .style("fill", "url(#legend-gradient)")
      .attr("rx", 4)
      .attr("ry", 4);

    legend
      .append("g")
      .attr("transform", `translate(0,${legendHeight})`)
      .call(legendAxis)
      .style("font-size", "10px");

    legend
      .append("text")
      .attr("x", legendWidth / 2)
      .attr("y", -5)
      .attr("text-anchor", "middle")
      .style("font-size", "11px")
      .style("font-weight", "600")
      .style("fill", "#374151")
      .text(viewMode === "duration" ? "Duration Scale" : "Match Count Scale");
  }, [data, viewMode, selectedArenas, allArenas, arenaNameMap]);

  const handleSelectAll = () => {
    setSelectedArenas([...allArenas]);
  };

  const handleClearAll = () => {
    setSelectedArenas([]);
  };

  const handleArenaToggle = (arena) => {
    setSelectedArenas((prev) =>
      prev.includes(arena) ? prev.filter((a) => a !== arena) : [...prev, arena]
    );
  };

  if (loading)
    return (
      <div className="bg-white rounded-lg p-6 shadow-lg">
        <div className="flex justify-center items-center h-32">
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-2"></div>
            <p className="text-gray-600">Loading arena data...</p>
          </div>
        </div>
      </div>
    );

  if (error)
    return (
      <div className="bg-white rounded-lg p-6 shadow-lg">
        <div className="flex justify-center items-center h-32">
          <div className="text-center">
            <p className="text-red-600 font-semibold mb-2">
              Error loading data
            </p>
            <p className="text-gray-600 text-sm">{error}</p>
          </div>
        </div>
      </div>
    );

  return (
    <div className="bg-white rounded-lg p-6 shadow-lg">
      <div
        id="arena-tooltip"
        className="fixed opacity-0 bg-gray-900 text-white px-3 py-2 rounded-lg text-sm pointer-events-none transition-opacity duration-200 shadow-lg z-50"
      />

      {showArena14Message && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg relative">
          <button
            onClick={() => setShowArena14Message(false)}
            className="absolute top-2 right-2 text-blue-500 hover:text-blue-700"
          >
            ✕
          </button>
          <div className="flex items-start">
            <div className="flex-shrink-0">
              <svg
                className="w-5 h-5 text-blue-400 mt-0.5"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-blue-800">
                To make viewing easier, Arena 14 has been deactivated.
              </h3>
              <div className="mt-1 text-sm text-blue-700">
                <p>
                  Arena 14 is divided into leagues (Challenger I, II, III,
                  Master I, II, III, Champion, Grand Champion and Ultimate Champion). You can reactivate it in the filters above if you
                  wish to view its data.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Arena Statistics</h1>
          <p className="text-gray-600 mt-2">
            {viewMode === "duration"
              ? "Analysis of average match duration across different arena levels"
              : "Analysis of total games played across different arena levels"}
          </p>
          <p className="text-sm text-blue-600 mt-2">
            💡 Click on any bar to view crown statistics for that arena
          </p>
          {searchParams.get("arena") && (
            <p className="text-sm text-green-600 mt-1">
              🎯 Currently viewing: <strong>{searchParams.get("arena")}</strong>
              <button
                onClick={() => {
                  setSelectedArenas([...allArenas]);
                  navigate("/arena-stats");
                }}
                className="ml-2 px-2 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
              >
                Show All Arenas
              </button>
            </p>
          )}
        </div>

        <div className="flex space-x-3">
          <button
            onClick={() => setViewMode("duration")}
            className={`flex flex-col items-center p-4 rounded-lg border-2 transition-all duration-200 ${
              viewMode === "duration"
                ? "border-blue-500 bg-blue-50 shadow-md"
                : "border-gray-200 bg-white hover:border-gray-300"
            }`}
          >
            <div
              className={`text-lg font-semibold ${
                viewMode === "duration" ? "text-blue-700" : "text-gray-600"
              }`}
            >
              ⏱️ Duration
            </div>
            <div className="text-sm text-gray-500 mt-1">Avg. match time</div>
          </button>

          <button
            onClick={() => setViewMode("matches")}
            className={`flex flex-col items-center p-4 rounded-lg border-2 transition-all duration-200 ${
              viewMode === "matches"
                ? "border-green-500 bg-green-50 shadow-md"
                : "border-gray-200 bg-white hover:border-gray-300"
            }`}
          >
            <div
              className={`text-lg font-semibold ${
                viewMode === "matches" ? "text-green-700" : "text-gray-600"
              }`}
            >
              📊 Game Count
            </div>
            <div className="text-sm text-gray-500 mt-1">Total matches</div>
          </button>
        </div>
      </div>

      <div className="mb-6 border border-gray-200 rounded-lg">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-full flex justify-between items-center p-4 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <svg
                className={`w-4 h-4 transform transition-transform ${
                  showFilters ? "rotate-180" : ""
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
              <h3 className="text-lg font-semibold text-gray-900">
                Filter Arenas
              </h3>
            </div>
            <span className="bg-blue-100 text-blue-800 text-sm px-2 py-1 rounded-full">
              {selectedArenas.length} of {allArenas.length} selected
            </span>
          </div>
          <div className="flex space-x-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleSelectAll();
              }}
              className="px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Select All
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleClearAll();
              }}
              className="px-3 py-1 text-sm bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 transition-colors"
            >
              Clear All
            </button>
          </div>
        </button>

        {showFilters && (
          <div className="p-4 border-t border-gray-200">
            <div className="max-h-60 overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                {allArenas.map((arena) => (
                  <label
                    key={arena}
                    className="flex items-center space-x-2 text-sm p-2 hover:bg-gray-50 rounded-md transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={selectedArenas.includes(arena)}
                      onChange={() => handleArenaToggle(arena)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-gray-700 font-medium">{arena}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-center overflow-x-auto">
        <svg ref={svgRef} className="bar-chart"></svg>
      </div>

      <div className="mt-4 text-sm text-gray-500 text-center">
        <p>
          {viewMode === "duration"
            ? "Hover over bars to see match counts | Click to view crown statistics | Arenas ordered numerically"
            : "Hover over bars to see average durations | Click to view crown statistics | Arenas ordered numerically"}
        </p>
      </div>
    </div>
  );
}
