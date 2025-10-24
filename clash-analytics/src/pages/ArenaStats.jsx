import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";

export default function ArenaStats() {
  const { data, loading, error } = useClashData("arenaStats");
  const svgRef = useRef();
  const [viewMode, setViewMode] = useState("duration"); // "duration" or "matches"

  useEffect(() => {
    if (!data || !data.length) return;

    // Clear previous SVG
    d3.select(svgRef.current).selectAll("*").remove();

    const parsedData = data.map(d => ({
      ...d,
      avg_duration: +d.avg_duration,
      matches: +d.matches,
      arena: d.arena
    }));

    const arenaMap = parsedData.reduce((acc, d) => {
      const arena = `Arena ${d.arena}`;
      if (!acc[arena]) acc[arena] = { totalDuration: 0, matches: 0 };
      acc[arena].totalDuration += (d.avg_duration || 0) * (d.matches || 0);
      acc[arena].matches += d.matches || 0;
      return acc;
    }, {});

    const chartData = Object.entries(arenaMap).map(([arena, vals]) => ({
      arena,
      avgDuration: vals.matches ? vals.totalDuration / vals.matches : 0,
      matches: vals.matches
    }));

    // Sort arenas numerically by arena number, not by data values
    chartData.sort((a, b) => {
      // Extract arena numbers from "Arena X" strings
      const aNum = parseInt(a.arena.replace('Arena ', ''));
      const bNum = parseInt(b.arena.replace('Arena ', ''));
      return aNum - bNum;
    });

    // Improved chart dimensions with more space
    const margin = { top: 80, right: 40, bottom: 120, left: 80 };
    const width = 1000 - margin.left - margin.right;
    const height = 600 - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Determine data values based on view mode
    const dataValues = chartData.map(d => 
      viewMode === "duration" ? d.avgDuration : d.matches
    );

    // Scales with better spacing - arena order remains consistent
    const x = d3.scaleBand()
      .domain(chartData.map(d => d.arena)) // Always use the same arena order
      .range([0, width])
      .padding(0.4);

    const y = d3.scaleLinear()
      .domain([0, d3.max(dataValues) * 1.15])
      .nice()
      .range([height, 0]);

    // Color scale based on view mode
    const color = viewMode === "duration" 
      ? d3.scaleLinear()
          .domain([0, d3.max(dataValues)])
          .range(["#10B981", "#EF4444", "#7C3AED"])
      : d3.scaleLinear()
          .domain([0, d3.max(dataValues)])
          .range(["#3B82F6", "#8B5CF6", "#EC4899"]);

    // Add grid lines for better readability
    svg.append("g")
      .attr("class", "grid")
      .call(d3.axisLeft(y)
        .tickSize(-width)
        .tickFormat("")
      )
      .style("stroke", "#e5e7eb")
      .style("stroke-dasharray", "2,2")
      .style("opacity", 0.7);

    // Create bars with hover effects
    const bars = svg.selectAll(".bar")
      .data(chartData)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", d => x(d.arena))
      .attr("y", d => y(viewMode === "duration" ? d.avgDuration : d.matches))
      .attr("width", x.bandwidth())
      .attr("height", d => height - y(viewMode === "duration" ? d.avgDuration : d.matches))
      .attr("fill", d => color(viewMode === "duration" ? d.avgDuration : d.matches))
      .attr("rx", 6)
      .attr("ry", 6)
      .style("cursor", "pointer")
      .style("transition", "all 0.2s ease")
      .on("mouseover", function(event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr("fill", d3.color(color(viewMode === "duration" ? d.avgDuration : d.matches)).brighter(0.3))
          .attr("y", y(viewMode === "duration" ? d.avgDuration : d.matches) - 5)
          .attr("height", height - y(viewMode === "duration" ? d.avgDuration : d.matches) + 5);
      })
      .on("mouseout", function(event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr("fill", color(viewMode === "duration" ? d.avgDuration : d.matches))
          .attr("y", y(viewMode === "duration" ? d.avgDuration : d.matches))
          .attr("height", height - y(viewMode === "duration" ? d.avgDuration : d.matches));
      });

    // Add value labels on bars
    svg.selectAll(".value-label")
      .data(chartData)
      .enter()
      .append("text")
      .attr("class", "value-label")
      .text(d => viewMode === "duration" 
        ? `${Math.round(d.avgDuration)}s` 
        : d.matches.toLocaleString()
      )
      .attr("x", d => x(d.arena) + x.bandwidth() / 2)
      .attr("y", d => y(viewMode === "duration" ? d.avgDuration : d.matches) - 10)
      .attr("text-anchor", "middle")
      .style("font-size", "12px")
      .style("font-weight", "bold")
      .style("fill", "#1f2937")
      .style("pointer-events", "none");

    // Add secondary metric labels
    svg.selectAll(".secondary-label")
      .data(chartData)
      .enter()
      .append("text")
      .attr("class", "secondary-label")
      .text(d => viewMode === "duration" 
        ? `${d.matches.toLocaleString()} matches` 
        : `${Math.round(d.avgDuration)}s avg`
      )
      .attr("x", d => x(d.arena) + x.bandwidth() / 2)
      .attr("y", d => y(viewMode === "duration" ? d.avgDuration : d.matches) + 25)
      .attr("text-anchor", "middle")
      .style("font-size", "10px")
      .style("fill", "#6b7280")
      .style("font-weight", "500")
      .style("pointer-events", "none");

    // Improved X-axis
    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .selectAll("text")
      .attr("transform", "rotate(-45)")
      .style("text-anchor", "end")
      .style("font-size", "11px")
      .style("font-weight", "500")
      .attr("dx", "-0.8em")
      .attr("dy", "0.15em");

    // Improved Y-axis with dynamic formatting
    const yAxis = viewMode === "duration" 
      ? d3.axisLeft(y).ticks(8).tickFormat(d => `${d}s`)
      : d3.axisLeft(y).ticks(8).tickFormat(d => d3.format(",")(d)); // Use comma formatting for match counts

    svg.append("g")
      .call(yAxis)
      .style("font-size", "11px")
      .style("font-weight", "500");

    // Y-axis label with dynamic text
    svg.append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -50)
      .attr("x", -height / 2)
      .attr("text-anchor", "middle")
      .style("fill", "#374151")
      .style("font-size", "13px")
      .style("font-weight", "600")
      .text(viewMode === "duration" ? "Average Duration (seconds)" : "Number of Matches");

    // X-axis label
    svg.append("text")
      .attr("x", width / 2)
      .attr("y", height + 80)
      .attr("text-anchor", "middle")
      .style("fill", "#374151")
      .style("font-size", "13px")
      .style("font-weight", "600")
      .text("Arena Levels");

    // Enhanced chart title
    svg.append("text")
      .attr("x", width / 2)
      .attr("y", -30)
      .attr("text-anchor", "middle")
      .style("font-size", "20px")
      .style("font-weight", "bold")
      .style("fill", "#111827")
      .text(viewMode === "duration" 
        ? "Average Game Duration by Arena" 
        : "Number of Games by Arena"
      );

    // Add subtitle
    svg.append("text")
      .attr("x", width / 2)
      .attr("y", -10)
      .attr("text-anchor", "middle")
      .style("font-size", "12px")
      .style("fill", "#6b7280")
      .style("font-weight", "normal")
      .text(viewMode === "duration" 
        ? "Longer durations may indicate more competitive matches" 
        : "Higher game counts show most popular arena levels"
      );

    // Add legend for color scale
    const legendWidth = 200;
    const legendHeight = 20;
    const legend = svg.append("g")
      .attr("transform", `translate(${width - legendWidth - 20}, -60)`);

    const legendScale = d3.scaleLinear()
      .domain([0, d3.max(dataValues)])
      .range([0, legendWidth]);

    const legendAxis = d3.axisBottom(legendScale)
      .ticks(5)
      .tickFormat(d => viewMode === "duration" 
        ? `${Math.round(d)}s` 
        : d3.format(",")(d) // Use comma formatting for match counts
      );

    legend.append("defs")
      .append("linearGradient")
      .attr("id", "legend-gradient")
      .selectAll("stop")
      .data(color.range().map((d, i, arr) => ({
        offset: `${(i / (arr.length - 1)) * 100}%`,
        color: d
      })))
      .enter()
      .append("stop")
      .attr("offset", d => d.offset)
      .attr("stop-color", d => d.color);

    legend.append("rect")
      .attr("width", legendWidth)
      .attr("height", legendHeight)
      .style("fill", "url(#legend-gradient)")
      .attr("rx", 4)
      .attr("ry", 4);

    legend.append("g")
      .attr("transform", `translate(0,${legendHeight})`)
      .call(legendAxis)
      .style("font-size", "10px");

    legend.append("text")
      .attr("x", legendWidth / 2)
      .attr("y", -5)
      .attr("text-anchor", "middle")
      .style("font-size", "11px")
      .style("font-weight", "600")
      .style("fill", "#374151")
      .text(viewMode === "duration" ? "Duration Scale" : "Match Count Scale");

  }, [data, viewMode]);

  if (loading) return (
    <div className="bg-white rounded-lg p-6 shadow-lg">
      <div className="flex justify-center items-center h-32">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-2"></div>
          <p className="text-gray-600">Loading arena data...</p>
        </div>
      </div>
    </div>
  );

  if (error) return (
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Arena Statistics
          </h1>
          <p className="text-gray-600 mt-2">
            {viewMode === "duration" 
              ? "Analysis of average match duration across different arena levels" 
              : "Analysis of total games played across different arena levels"
            }
          </p>
        </div>
        
        {/* Toggle Switch */}
        <div className="flex items-center space-x-3 bg-gray-50 rounded-lg p-2">
          <span className={`text-sm font-medium px-3 py-1 rounded-md transition-colors ${
            viewMode === "duration" 
              ? "bg-white text-gray-900 shadow-sm" 
              : "text-gray-600"
          }`}>
            Duration
          </span>
          
          <button
            onClick={() => setViewMode(prev => prev === "duration" ? "matches" : "duration")}
            className="relative inline-flex h-6 w-11 items-center rounded-full bg-gray-200 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                viewMode === "matches" ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
          
          <span className={`text-sm font-medium px-3 py-1 rounded-md transition-colors ${
            viewMode === "matches" 
              ? "bg-white text-gray-900 shadow-sm" 
              : "text-gray-600"
          }`}>
            Game Count
          </span>
        </div>
      </div>

      <div className="flex justify-center overflow-x-auto">
        <svg 
          ref={svgRef}
          className="bar-chart"
        ></svg>
      </div>
      
      <div className="mt-4 text-sm text-gray-500 text-center">
        <p>
          {viewMode === "duration" 
            ? "Hover over bars to see match counts | Arenas ordered numerically" 
            : "Hover over bars to see average durations | Arenas ordered numerically"
          }
        </p>
      </div>
    </div>
  );
}