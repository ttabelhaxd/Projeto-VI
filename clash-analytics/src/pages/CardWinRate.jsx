// src/pages/CardWinRate.jsx
import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";

export default function CardWinRate() {
  const { data, loading, error } = useClashData("cardSummary");
  const ref = useRef();
  const [topN, setTopN] = useState(20);

  useEffect(() => {
    if (!data.length) return;

    const topCards = data.slice(0, topN);
    const cards = topCards.map(d => d.card);
    const winRates = topCards.map(d => d.win_rate);

    d3.select(ref.current).selectAll("*").remove();

    const width = 800;
    const height = 400;
    const svg = d3.select(ref.current).attr("width", width).attr("height", height);

    const x = d3.scaleBand().domain(cards).range([0, width]).padding(0.1);
    const y = d3.scaleLinear().domain([0, 1]).range([height, 0]);

    svg.append("g")
      .selectAll("rect")
      .data(cards)
      .join("rect")
      .attr("x", d => x(d))
      .attr("y", (d, i) => y(winRates[i]))
      .attr("width", x.bandwidth())
      .attr("height", (d, i) => height - y(winRates[i]))
      .attr("fill", "orange");

    svg.append("g").call(d3.axisLeft(y).tickFormat(d3.format(".0%")));
    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x))
      .selectAll("text")
      .attr("transform", "rotate(-45)")
      .style("text-anchor", "end");

  }, [data, topN]);

  if (loading) return <div className="text-white">Loading card win data...</div>;
  if (error) return <div className="text-red-400">Error: {error}</div>;

  return (
    <div className="bg-gray-900 rounded-lg p-6 shadow-xl">
      <h1 className="text-2xl font-bold text-white mb-4">Card Win Rate</h1>
      <svg ref={ref}></svg>
    </div>
  );
}
