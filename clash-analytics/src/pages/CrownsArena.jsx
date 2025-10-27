// src/pages/CrownsArena.jsx
import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";

export default function CrownsArena() {
  const { data, loading, error } = useClashData("crownsummary");
  const ref = useRef();
  const [selectedArenas, setSelectedArenas] = useState([]);

  // Criar mapeamento de IDs para nomes sequenciais
  const getArenaNameMap = () => {
    const sortedArenas = [...new Set(data.map(d => d.arena))].sort();
    const arenaMap = {};
    sortedArenas.forEach((arenaId, index) => {
      arenaMap[arenaId] = `Arena ${index + 1}`;
    });
    return arenaMap;
  };

  const arenaNameMap = getArenaNameMap();

  useEffect(() => {
    if (!data.length) return;

    d3.select(ref.current).selectAll("*").remove();

    const margin = { top: 40, right: 80, bottom: 60, left: 60 };
    const width = 1200 - margin.left - margin.right;
    const height = 400 - margin.top - margin.bottom;

    const svg = d3.select(ref.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Filter data for selected arenas or use all if none selected
    const filteredData = selectedArenas.length > 0 
      ? data.filter(d => selectedArenas.includes(d.arena))
      : data.slice(0, 14); // Limit to first 20 arenas if none selected

    // Prepare data for line chart
    const crownTypes = ['crown_1_percentage', 'crown_2_percentage', 'crown_3_percentage'];
    const crownLabels = {
      'crown_1_percentage': '1-Crown Games',
      'crown_2_percentage': '2-Crown Games', 
      'crown_3_percentage': '3-Crown Games'
    };
    const crownColors = {
      'crown_1_percentage': '#3b82f6', // blue
      'crown_2_percentage': '#10b981', // green
      'crown_3_percentage': '#ef4444'  // red
    };

    // Criar array ordenada de arenas para o eixo X
    const sortedArenas = [...new Set(filteredData.map(d => d.arena))].sort();
    
    // Criar escala de ponto para o eixo X com nomes sequenciais
    const x = d3.scalePoint()
      .domain(sortedArenas.map(arenaId => arenaNameMap[arenaId]))
      .range([0, width])
      .padding(0.5);

    const y = d3.scaleLinear()
      .domain([0, 100])
      .range([height, 0]);

    // Add grid lines
    svg.append("g")
      .attr("class", "grid")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x)
        .tickSize(-height)
        .tickFormat("")
      )
      .style("stroke-dasharray", "3,3")
      .style("opacity", 0.3)
      .style("stroke", "#94a3b8");

    svg.append("g")
      .attr("class", "grid")
      .call(d3.axisLeft(y)
        .tickSize(-width)
        .tickFormat("")
      )
      .style("stroke-dasharray", "3,3")
      .style("opacity", 0.3)
      .style("stroke", "#94a3b8");

    // Create line generators for each crown type
    const line = d3.line()
      .x(d => x(arenaNameMap[d.arena]))
      .y(d => y(d.value))
      .curve(d3.curveMonotoneX);

    // Draw lines for each crown type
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

      // Add circles for data points
      svg.selectAll(`.dot-${crownType}`)
        .data(crownData)
        .enter()
        .append("circle")
        .attr("class", `dot-${crownType}`)
        .attr("cx", d => x(arenaNameMap[d.arena]))
        .attr("cy", d => y(d.value))
        .attr("r", 4)
        .attr("fill", crownColors[crownType])
        .attr("stroke", "white")
        .attr("stroke-width", 1);
    });

    // Add axes
    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .style("color", "#cbd5e1")
      .append("text")
      .attr("x", width / 2)
      .attr("y", 40)
      .attr("fill", "#cbd5e1")
      .style("text-anchor", "middle")
      .text("Arena");

    svg.append("g")
      .call(d3.axisLeft(y))
      .style("color", "#cbd5e1")
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -40)
      .attr("x", -height / 2)
      .attr("fill", "#cbd5e1")
      .style("text-anchor", "middle")
      .text("Percentage of Games (%)");

    // Add legend
    const legend = svg.append("g")
      .attr("transform", `translate(${width - 150}, 0)`);

    crownTypes.forEach((crownType, i) => {
      const legendRow = legend.append("g")
        .attr("transform", `translate(0, ${i * 25})`);

      legendRow.append("rect")
        .attr("width", 15)
        .attr("height", 3)
        .attr("y", 9)
        .attr("fill", crownColors[crownType]);

      legendRow.append("text")
        .attr("x", 20)
        .attr("y", 15)
        .attr("fill", "#cbd5e1")
        .style("font-size", "12px")
        .text(crownLabels[crownType]);
    });

    // Add title
    svg.append("text")
      .attr("x", width / 2)
      .attr("y", -10)
      .attr("text-anchor", "middle")
      .style("font-size", "16px")
      .style("font-weight", "bold")
      .style("fill", "#f1f5f9")
      .text("Crown Difference Distribution by Arena");

  }, [data, selectedArenas, arenaNameMap]);

  // Arena selection handler
  const handleArenaSelect = (arena) => {
    setSelectedArenas(prev => 
      prev.includes(arena) 
        ? prev.filter(a => a !== arena)
        : [...prev, arena]
    );
  };

  if (loading) return <div className="text-white">Loading crown difference data...</div>;
  if (error) return <div className="text-red-400">Error: {error}</div>;

  return (
    <div className="bg-gray-900 rounded-lg p-6 shadow-xl">
      <h1 className="text-2xl font-bold text-white mb-4">Crown Difference by Arena</h1>
      
      {/* Arena Selection */}
      <div className="mb-6">
        <h3 className="text-white mb-2">Select Arenas to Display:</h3>
        <div className="flex flex-wrap gap-2">
          {data.slice(0, 15).map(d => (
            <button
              key={d.arena}
              onClick={() => handleArenaSelect(d.arena)}
              className={`px-3 py-1 rounded text-sm ${
                selectedArenas.includes(d.arena)
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              {arenaNameMap[d .arena]}
            </button>
          ))}
        </div>
        {selectedArenas.length === 0 && (
          <p className="text-yellow-400 text-sm mt-2">
            Showing all the arenas. Select specific arenas to filter.
          </p>
        )}
      </div>

      <svg ref={ref}></svg>
      
      <div className="mt-4 text-gray-300 text-sm">
        <p>This chart shows the percentage distribution of 1-crown, 2-crown, and 3-crown games across different arenas.</p>
      </div>
    </div>
  );
}