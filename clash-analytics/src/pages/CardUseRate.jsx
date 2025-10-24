// src/pages/CardUseRate.jsx
import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";

export default function CardUseRate() {
  const { data, loading, error } = useClashData("cardSummary");
  const ref = useRef();
  const [topN, setTopN] = useState(20);

  useEffect(() => {
    if (!data.length) return;

    const topCards = data.slice(0, topN);
    const cards = topCards.map(d => d.card);
    const usage = topCards.map(d => d.matches);

    d3.select(ref.current).selectAll("*").remove();

    const margin = { top: 40, right: 30, bottom: 100, left: 80 };
    const width = 1000 - margin.left - margin.right;
    const height = 500 - margin.top - margin.bottom;

    const svg = d3.select(ref.current)
      .attr("width", width + margin.left + margin.right)
      .attr("height", height + margin.top + margin.bottom)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleBand().domain(cards).range([0, width]).padding(0.2);
    const y = d3.scaleLinear().domain([0, d3.max(usage)]).nice().range([height, 0]);

    svg.append("g")
      .selectAll("rect")
      .data(cards)
      .join("rect")
      .attr("x", d => x(d))
      .attr("y", (d, i) => y(usage[i]))
      .attr("width", x.bandwidth())
      .attr("height", (d, i) => height - y(usage[i]))
      .attr("fill", "teal")
      .attr("rx", 3)
      .attr("ry", 3);

    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .selectAll("text")
      .attr("transform", "rotate(-45)")
      .style("text-anchor", "end");

    svg.append("g").call(d3.axisLeft(y));

  }, [data, topN]);

  if (loading) return <div className="text-white">Loading card data...</div>;
  if (error) return <div className="text-red-400">Error: {error}</div>;

  return (
    <div className="bg-gray-900 rounded-lg p-6 shadow-xl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-white">Card Usage Rates</h1>
        <select 
          value={topN} 
          onChange={(e) => setTopN(Number(e.target.value))}
          className="bg-gray-800 text-white px-3 py-2 rounded border border-gray-600"
        >
          <option value={10}>Top 10</option>
          <option value={20}>Top 20</option>
          <option value={30}>Top 30</option>
          <option value={50}>Top 50</option>
        </select>
      </div>
      <svg ref={ref}></svg>
    </div>
  );
}
