import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";

export default function CrownsArena() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data, loading, error } = useClashData("crownsummary");
  const ref = useRef();
  const [selectedArenas, setSelectedArenas] = useState([]);
  const [allArenas, setAllArenas] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [arenaNameMap, setArenaNameMap] = useState({});

  useEffect(() => {
    if (!data || !data.length) return;

    const uniqueArenas = [...new Set(data.map(d => d.arena))].sort((a, b) => a - b);
    
    const nameMapping = {};
    const sequentialArenas = uniqueArenas.map((arenaId, index) => {
      const sequentialName = `Arena ${index + 1}`;
      nameMapping[arenaId] = sequentialName;
      return sequentialName;
    });

    setArenaNameMap(nameMapping);
    setAllArenas(sequentialArenas);
    
    const arenaFromUrl = searchParams.get('arena');
    
    if (arenaFromUrl && sequentialArenas.includes(arenaFromUrl)) {
      setSelectedArenas([arenaFromUrl]);
      setShowFilters(true); 
    } else if (selectedArenas.length === 0) {
      setSelectedArenas(sequentialArenas);
    }
  }, [data, searchParams]);

  const handleCircleClick = (arenaId, arenaName) => {
    navigate(`/arena-stats?arena=${encodeURIComponent(arenaName)}`);
  };

  const handleBarClick = (arenaName) => {
    navigate(`/arena-stats?arena=${encodeURIComponent(arenaName)}`);
  };

  useEffect(() => {
    if (!data.length || selectedArenas.length === 0 || Object.keys(arenaNameMap).length === 0) {
      d3.select(ref.current).selectAll("*").remove();
      
      if (selectedArenas.length === 0 && data && data.length) {
        const svg = d3.select(ref.current)
          .attr("width", 1200)
          .attr("height", 500);
        svg.append("text")
          .attr("x", 600)
          .attr("y", 250)
          .attr("text-anchor", "middle")
          .style("font-size", "16px")
          .style("fill", "#6b7280")
          .text("Please select at least one arena to display data");
      }
      return;
    }

    d3.select(ref.current).selectAll("*").remove();

    const margin = { top: 80, right: 80, bottom: 140, left: 100 };
    const width = 1200 - margin.left - margin.right;
    const height = 500 - margin.top - margin.bottom;

    const svg = d3.select(ref.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const reverseNameMap = {};
    Object.keys(arenaNameMap).forEach(originalId => {
      reverseNameMap[arenaNameMap[originalId]] = originalId;
    });

    const filteredData = data.filter(d => 
      selectedArenas.includes(arenaNameMap[d.arena])
    );

    const sortedArenas = [...new Set(filteredData.map(d => d.arena))].sort();
    
    const x = d3.scalePoint()
      .domain(sortedArenas.map(arenaId => arenaNameMap[arenaId]))
      .range([0, width])
      .padding(0.5);

    const y = d3.scaleLinear()
      .domain([0, 100])
      .range([height, 0]);

    svg.append("g")
      .attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x)
        .tickSize(-height)
        .tickFormat("")
      )
      .style("stroke-dasharray", "3,3")
      .style("opacity", 0.3)
      .style("stroke", "#e5e7eb");

    svg.append("g")
      .attr("class", "grid")
      .call(d3.axisLeft(y)
        .tickSize(-width)
        .tickFormat("")
      )
      .style("stroke-dasharray", "3,3")
      .style("opacity", 0.3)
      .style("stroke", "#e5e7eb");

    const crownTypes = ['crown_1_percentage', 'crown_2_percentage', 'crown_3_percentage'];
    const crownLabels = {
      'crown_1_percentage': '1-Crown Games',
      'crown_2_percentage': '2-Crown Games', 
      'crown_3_percentage': '3-Crown Games'
    };
    const crownColors = {
      'crown_1_percentage': '#3b82f6', 
      'crown_2_percentage': '#10b981', 
      'crown_3_percentage': '#ef4444'  
    };

    const line = d3.line()
      .x(d => x(arenaNameMap[d.arena]))
      .y(d => y(d.value))
      .curve(d3.curveMonotoneX);

    crownTypes.forEach(crownType => {
      const crownData = filteredData.map(d => ({
        arena: d.arena,
        value: d[crownType]
      }));

      svg.append("path")
        .datum(crownData)
        .attr("fill", "none")
        .attr("stroke", crownColors[crownType])
        .attr("stroke-width", 3)
        .attr("d", line);

      svg.selectAll(`.dot-${crownType}`)
        .data(crownData)
        .enter()
        .append("circle")
        .attr("class", `dot-${crownType}`)
        .attr("cx", d => x(arenaNameMap[d.arena]))
        .attr("cy", d => y(d.value))
        .attr("r", 6)
        .attr("fill", crownColors[crownType])
        .attr("stroke", "white")
        .attr("stroke-width", 2)
        .style("cursor", "pointer")
        .style("transition", "all 0.2s ease")
        .on("mouseover", function(event, d) {
          d3.select(this)
            .transition()
            .duration(200)
            .attr("r", 10)
            .attr("stroke-width", 3)
            .style("filter", "drop-shadow(0 0 4px rgba(0,0,0,0.3))");

          const tooltip = d3.select("#crowns-tooltip");
          tooltip
            .style("opacity", 1)
            .html(`
              <div class="font-semibold mb-1">${arenaNameMap[d.arena]}</div>
              <div class="flex items-center mb-1">
                <div class="w-3 h-3 rounded-full mr-2" style="background-color: ${crownColors[crownType]}"></div>
                <span>${crownLabels[crownType]}: <span class="font-medium">${d.value.toFixed(1)}%</span></span>
              </div>
              <div class="text-xs text-blue-400 mt-1">Click to view arena statistics →</div>
            `)
            .style("left", `${event.pageX + 15}px`)
            .style("top", `${event.pageY - 70}px`);
        })
        .on("mouseout", function() {
          d3.select(this)
            .transition()
            .duration(200)
            .attr("r", 6)
            .attr("stroke-width", 2)
            .style("filter", "none");

          d3.select("#crowns-tooltip").style("opacity", 0);
        })
        .on("click", function(event, d) {
          handleCircleClick(d.arena, arenaNameMap[d.arena]);
        });
    });

    const xAxis = svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x));

    xAxis.selectAll("text")
      .attr("transform", "rotate(-45)")
      .style("text-anchor", "end")
      .style("font-size", "11px")
      .style("font-weight", "500")
      .attr("dx", "-0.8em")
      .attr("dy", "0.8em");

    svg.append("g")
      .call(d3.axisLeft(y).ticks(10).tickFormat(d => `${d}%`))
      .style("font-size", "11px")
      .style("font-weight", "500");

    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -70)
      .attr("x", -height / 2)
      .attr("text-anchor", "middle")
      .style("fill", "#374151")
      .style("font-size", "13px")
      .style("font-weight", "600")
      .text("Percentage of Games (%)");

    svg.append("text")
      .attr("x", width / 2)
      .attr("y", height + 100)
      .attr("text-anchor", "middle")
      .style("fill", "#374151")
      .style("font-size", "13px")
      .style("font-weight", "600")
      .text("Arena Levels");

    svg.append("text")
      .attr("x", width / 2)
      .attr("y", -40)
      .attr("text-anchor", "middle")
      .style("font-size", "20px")
      .style("font-weight", "bold")
      .style("fill", "#111827")
      .text("Crown Difference Distribution by Arena");

    svg.append("text")
      .attr("x", width / 2)
      .attr("y", -20)
      .attr("text-anchor", "middle")
      .style("font-size", "12px")
      .style("fill", "#6b7280")
      .text("Percentage of games ending with 1, 2, or 3 crown differences");

    const legend = svg.append("g")
      .attr("transform", `translate(${width - 200}, -60)`);

    crownTypes.forEach((crownType, i) => {
      const legendRow = legend.append("g")
        .attr("transform", `translate(0, ${i * 25})`);

      legendRow.append("rect")
        .attr("width", 20)
        .attr("height", 3)
        .attr("y", -10)
        .attr("fill", crownColors[crownType]);

      legendRow.append("text")
        .attr("x", 25)
        .attr("y", -5)
        .style("fill", "#374151")
        .style("font-size", "12px")
        .style("font-weight", "500")
        .text(crownLabels[crownType]);
    });

  }, [data, selectedArenas, arenaNameMap]);

  const handleSelectAll = () => {
    setSelectedArenas([...allArenas]);
  };

  const handleClearAll = () => {
    setSelectedArenas([]);
  };

  const handleArenaToggle = (arena) => {
    setSelectedArenas(prev => 
      prev.includes(arena)
        ? prev.filter(a => a !== arena)
        : [...prev, arena]
    );
  };

  if (loading)
    return (
      <div className="bg-white rounded-lg p-6 shadow-lg">
        <div className="flex justify-center items-center h-32">
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-2"></div>
            <p className="text-gray-600">Loading crown difference data...</p>
          </div>
        </div>
      </div>
    );

  if (error)
    return (
      <div className="bg-white rounded-lg p-6 shadow-lg">
        <div className="flex justify-center items-center h-32">
          <div className="text-center">
            <p className="text-red-600 font-semibold mb-2">Error loading data</p>
            <p className="text-gray-600 text-sm">{error}</p>
          </div>
        </div>
      </div>
    );

  return (
    <div className="bg-white rounded-lg p-6 shadow-lg">
      <div
        id="crowns-tooltip"
        className="fixed opacity-0 bg-gray-900 text-white px-3 py-2 rounded-lg text-sm pointer-events-none transition-opacity duration-200 shadow-lg z-50 min-w-[160px]"
      />

      <div className="flex flex-col mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Crown Difference by Arena</h1>
        <p className="text-gray-600">
          Analysis of crown difference distribution across different arena levels
        </p>
        <p className="text-sm text-blue-600 mt-2">
          💡 Click on any data point to view detailed statistics for that arena
        </p>
        {searchParams.get('arena') && (
          <p className="text-sm text-green-600 mt-1">
            🎯 Currently viewing: <strong>{searchParams.get('arena')}</strong>
            <button
              onClick={() => {
                setSelectedArenas([...allArenas]);
                navigate('/crowns-arena');
              }}
              className="ml-2 px-2 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
            >
              Show All Arenas
            </button>
          </p>
        )}
      </div>

      <div className="mb-6 border border-gray-200 rounded-lg">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-full flex justify-between items-center p-4 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <svg
                className={`w-4 h-4 transform transition-transform ${showFilters ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
              <h3 className="text-lg font-semibold text-gray-900">Filter Arenas</h3>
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
                {allArenas.map(arena => (
                  <label key={arena} className="flex items-center space-x-2 text-sm p-2 hover:bg-gray-50 rounded-md transition-colors">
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
        <svg ref={ref}></svg>
      </div>

      <div className="mt-6 text-sm text-gray-500 text-center">
        <p>
          Hover over data points to see exact percentages | Click to view arena statistics | Arenas ordered numerically
        </p>
      </div>
    </div>
  );
}