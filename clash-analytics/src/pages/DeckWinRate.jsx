// src/pages/DeckWinRate.jsx
import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";

export default function DeckWinRate() {
  const { data, loading, error } = useClashData("deckSummary");
  const ref = useRef();
  const [topN, setTopN] = useState(20);

  useEffect(() => {
    if (!data.length) return;

    const topDecks = data.slice(0, topN);
    const decks = topDecks.map(d => d.deck_sig);
    const winRates = topDecks.map(d => d.win_rate);

    d3.select(ref.current).selectAll("*").remove();

    const width = 800;
    const height = 400;
    const svg = d3.select(ref.current).attr("width", width).attr("height", height);

    const x = d3.scaleBand().domain(decks).range([0, width]).padding(0.1);
    const y = d3.scaleLinear().domain([0, 1]).range([height, 0]);

    svg.append("g")
      .selectAll("rect")
      .data(decks)
      .join("rect")
      .attr("x", d => x(d))
      .attr("y", (d, i) => y(winRates[i]))
      .attr("width", x.bandwidth())
      .attr("height", (d, i) => height - y(winRates[i]))
      .attr("fill", "purple");

    svg.append("g").call(d3.axisLeft(y).tickFormat(d3.format(".0%")));
    svg.append("g")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x).tickFormat(""));

  }, [data, topN]);

  if (loading) return <div className="text-white">Loading deck win data...</div>;
  if (error) return <div className="text-red-400">Error: {error}</div>;

  return (
    <div className="bg-gray-900 rounded-lg p-6 shadow-xl">
      <h1 className="text-2xl font-bold text-white mb-4">Deck Win Rate</h1>
      <svg ref={ref}></svg>
    </div>
  );
}
