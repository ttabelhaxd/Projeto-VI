// src/pages/CardComparison.jsx
import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import * as d3 from "d3";
import useClashData from "../hooks/useClashData";
import elixirIcon from "../assets/Elixir.png";

export default function CardComparison() {
  const { data: cardData, loading, error } = useClashData("cardDetails");
  const ref = useRef();
  const [selectedType, setSelectedType] = useState("all");
  const [card1, setCard1] = useState("");
  const [card2, setCard2] = useState("");
  const [availableCards, setAvailableCards] = useState([]);
  const [chartType] = useState("radar");

  // === Data normalization & helpers ===
  const validCardData = useMemo(
    () =>
      cardData && Array.isArray(cardData)
        ? cardData.filter((c) => c && c.name)
        : [],
    [cardData]
  );

  const cardTypes = useMemo(
    () => [
      "all",
      ...new Set(validCardData.map((card) => card.type).filter(Boolean)),
    ],
    [validCardData]
  );

  useEffect(() => {
    if (!validCardData.length) {
      setAvailableCards([]);
      return;
    }
    const filtered =
      selectedType === "all"
        ? validCardData
        : validCardData.filter((card) => card.type === selectedType);

    setAvailableCards(filtered);
  }, [validCardData, selectedType]);

  useEffect(() => {
    if (card1 && !availableCards.find((c) => c.name === card1)) setCard1("");
    if (card2 && !availableCards.find((c) => c.name === card2)) setCard2("");
  }, [availableCards, card1, card2]);

  const selectedCard1 = availableCards.find((card) => card.name === card1);
  const selectedCard2 = availableCards.find((card) => card.name === card2);

  const getAllCommonFields = useCallback(() => {
    if (!selectedCard1 || !selectedCard2) return [];
    const keys = [
      ...new Set([
        ...Object.keys(selectedCard1 || {}),
        ...Object.keys(selectedCard2 || {}),
      ]),
    ];
    return keys.filter((field) => {
      const v1 = selectedCard1[field];
      const v2 = selectedCard2[field];
      return v1 != null && v2 != null && v1 !== "" && v2 !== "";
    });
  }, [selectedCard1, selectedCard2]);

  // === Radar chart data prep ===
  const prepareRadarData = useCallback(() => {
    if (!selectedCard1 || !selectedCard2) return [];

    const commonFields = getAllCommonFields();

    const perFieldLevels = {};
    commonFields.forEach((field) => {
      const v1 = selectedCard1[field];
      const v2 = selectedCard2[field];
      if (typeof v1 === "string" || typeof v2 === "string") {
        const maybe = [v1, v2].filter((v) => v != null).map(String);
        perFieldLevels[field] = [...new Set(maybe)];
      }
    });

    const rows = commonFields
      .filter((field) => !["name", "image", "type", "id"].includes(field))
      .map((field) => {
        const v1 = selectedCard1[field];
        const v2 = selectedCard2[field];

        let n1 = 0,
          n2 = 0;
        let inferredType = typeof v1;

        if (typeof v1 === "number" && typeof v2 === "number") {
          n1 = v1;
          n2 = v2;
          inferredType = "number";
        } else if (typeof v1 === "boolean" && typeof v2 === "boolean") {
          n1 = v1 ? 1 : 0;
          n2 = v2 ? 1 : 0;
          inferredType = "boolean";
        } else if (typeof v1 === "string" && typeof v2 === "string") {
          const p1 = parseFloat(v1);
          const p2 = parseFloat(v2);
          if (!isNaN(p1) && !isNaN(p2)) {
            n1 = p1;
            n2 = p2;
            inferredType = "number_string";
          } else {
            const levels = perFieldLevels[field] || [];
            n1 = levels.indexOf(String(v1)) + 1;
            n2 = levels.indexOf(String(v2)) + 1;
            inferredType = "categorical";
          }
        } else {
          const p1 = parseFloat(v1);
          const p2 = parseFloat(v2);
          if (!isNaN(p1) && !isNaN(p2)) {
            n1 = p1;
            n2 = p2;
            inferredType = "mixed_number";
          }
        }

        return {
          field,
          card1: v1,
          card2: v2,
          numericVal1: n1,
          numericVal2: n2,
          displayVal1: typeof v1 === "number" ? v1.toFixed(1) : String(v1),
          displayVal2: typeof v2 === "number" ? v2.toFixed(1) : String(v2),
          inferredType,
        };
      })
      .filter((r) => !isNaN(r.numericVal1) && !isNaN(r.numericVal2));

    const normalized = rows.map((r) => {
      const max = Math.max(r.numericVal1, r.numericVal2);
      const normVal1 = max > 0 ? r.numericVal1 / max : 0;
      const normVal2 = max > 0 ? r.numericVal2 / max : 0;
      return {
        ...r,
        normVal1,
        normVal2,
        isNumeric: ["number", "number_string", "mixed_number"].includes(
          r.inferredType
        ),
      };
    });

    return normalized;
  }, [selectedCard1, selectedCard2, getAllCommonFields]);

  const radarData = useMemo(() => prepareRadarData(), [prepareRadarData]);
  const commonFields = useMemo(
    () => getAllCommonFields(),
    [getAllCommonFields]
  );

  // === Radar chart rendering (fixed alignment) ===
  // === Radar chart rendering (lines go directly to points) ===
  // === Radar chart rendering (no numbers, with tooltips) ===
  const createRadarChart = useCallback(
    (radarDataParam) => {
      if (!ref.current) return;

      // clear
      d3.select(ref.current).selectAll("*").remove();

      if (!radarDataParam || radarDataParam.length === 0) {
        const svgEmpty = d3
          .select(ref.current)
          .append("svg")
          .attr("viewBox", `0 0 600 400`)
          .attr("preserveAspectRatio", "xMidYMid meet");

        svgEmpty
          .append("text")
          .attr("x", 300)
          .attr("y", 200)
          .attr("text-anchor", "middle")
          .attr("fill", "#6B7280")
          .attr("font-size", "16px")
          .text("No common data available for radar chart");
        return;
      }

      // layout
      const width = 900;
      const height = 700;
      const margin = { top: 80, right: 80, bottom: 80, left: 80 };
      const innerW = width - margin.left - margin.right;
      const innerH = height - margin.top - margin.bottom;
      const radius = Math.min(innerW, innerH) / 2;

      const svgRoot = d3
        .select(ref.current)
        .append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .attr("preserveAspectRatio", "xMidYMid meet");

      const svg = svgRoot
        .append("g")
        .attr(
          "transform",
          `translate(${margin.left + innerW / 2}, ${margin.top + innerH / 2})`
        );

      // angles
      const N = radarDataParam.length;
      const angleSlice = (2 * Math.PI) / N;
      const axes = radarDataParam.map((d, i) => ({
        ...d,
        angle: i * angleSlice - Math.PI / 2,
      }));

      // single radial scale for consistency
      const rScale = d3.scaleLinear().domain([0, 1]).range([0, radius]);

      const dotRadiusPx = 6; // Slightly larger for better hover

      // grid levels - REMOVED number labels
      const gridLevels = 5;
      for (let level = 1; level <= gridLevels; level++) {
        const r = (radius * level) / gridLevels;
        svg
          .append("circle")
          .attr("r", r)
          .attr("fill", "none")
          .attr("stroke", "#D1D5DB")
          .attr("stroke-width", 0.5)
          .attr("stroke-dasharray", "2,2");

        // Removed the number labels from grid circles
      }

      // axes lines and labels (keeping field names)
      axes.forEach((a) => {
        const x = Math.cos(a.angle) * radius;
        const y = Math.sin(a.angle) * radius;

        svg
          .append("line")
          .attr("x1", 0)
          .attr("y1", 0)
          .attr("x2", x)
          .attr("y2", y)
          .attr("stroke", "#D1D5DB")
          .attr("stroke-width", 1);

        svg
          .append("text")
          .attr("x", Math.cos(a.angle) * (radius + 24))
          .attr("y", Math.sin(a.angle) * (radius + 24))
          .attr("text-anchor", "middle")
          .attr("fill", "#374151")
          .attr("font-size", "11px")
          .attr("font-weight", "700")
          .text(a.field.replace(/_/g, " ").toUpperCase());

        // REMOVED the value labels that were showing displayVal1 and displayVal2
      });

      // Calculate point coordinates for both cards
      const card1Points = axes.map((a, i) => ({
        x: Math.cos(a.angle) * rScale(a.normVal1),
        y: Math.sin(a.angle) * rScale(a.normVal1),
        field: a.field,
        displayVal: a.displayVal1,
        cardName: selectedCard1?.name || "Card 1",
        color: "#4F46E5",
      }));

      const card2Points = axes.map((a, i) => ({
        x: Math.cos(a.angle) * rScale(a.normVal2),
        y: Math.sin(a.angle) * rScale(a.normVal2),
        field: a.field,
        displayVal: a.displayVal2,
        cardName: selectedCard2?.name || "Card 2",
        color: "#DC2626",
      }));

      // Create line data (arrays of [x, y] coordinates)
      const card1LineData = card1Points.map((p) => [p.x, p.y]);
      const card2LineData = card2Points.map((p) => [p.x, p.y]);

      // Create straight line generator (not radial)
      const lineGenerator = d3
        .line()
        .x((d) => d[0])
        .y((d) => d[1])
        .curve(d3.curveLinearClosed);

      // Draw paths as straight lines between points
      svg
        .append("path")
        .datum(card1LineData)
        .attr("d", lineGenerator)
        .attr("fill", "rgba(79, 70, 229, 0.28)")
        .attr("stroke", "#4F46E5")
        .attr("stroke-width", 2)
        .attr("stroke-linejoin", "round")
        .attr("stroke-linecap", "round");

      svg
        .append("path")
        .datum(card2LineData)
        .attr("d", lineGenerator)
        .attr("fill", "rgba(220, 38, 38, 0.28)")
        .attr("stroke", "#DC2626")
        .attr("stroke-width", 2)
        .attr("stroke-linejoin", "round")
        .attr("stroke-linecap", "round");

      // Create tooltip
      const tooltip = d3
        .select("body")
        .append("div")
        .attr("class", "radar-tooltip")
        .style("position", "absolute")
        .style("background", "rgba(0, 0, 0, 0.8)")
        .style("color", "white")
        .style("padding", "8px 12px")
        .style("border-radius", "4px")
        .style("font-size", "12px")
        .style("pointer-events", "none")
        .style("opacity", 0)
        .style("z-index", 1000)
        .style("border", "1px solid #4B5563");

      // Draw points with hover interactions
      svg
        .selectAll(".card1-point")
        .data(card1Points)
        .enter()
        .append("circle")
        .attr("class", "card1-point")
        .attr("cx", (d) => d.x)
        .attr("cy", (d) => d.y)
        .attr("r", dotRadiusPx)
        .attr("fill", "#4F46E5")
        .attr("stroke", "#fff")
        .attr("stroke-width", 1.5)
        .style("cursor", "pointer")
        .on("mouseover", function (event, d) {
          tooltip.transition().duration(200).style("opacity", 1);
          tooltip
            .html(
              `
        <div><strong>${d.cardName}</strong></div>
        <div>${d.field.replace(/_/g, " ")}: <strong>${
                d.displayVal
              }</strong></div>
      `
            )
            .style("left", event.pageX + 10 + "px")
            .style("top", event.pageY - 28 + "px");

          d3.select(this)
            .transition()
            .duration(200)
            .attr("r", dotRadiusPx * 1.5)
            .attr("stroke-width", 2);
        })
        .on("mouseout", function () {
          tooltip.transition().duration(200).style("opacity", 0);

          d3.select(this)
            .transition()
            .duration(200)
            .attr("r", dotRadiusPx)
            .attr("stroke-width", 1.5);
        });

      svg
        .selectAll(".card2-point")
        .data(card2Points)
        .enter()
        .append("circle")
        .attr("class", "card2-point")
        .attr("cx", (d) => d.x)
        .attr("cy", (d) => d.y)
        .attr("r", dotRadiusPx)
        .attr("fill", "#DC2626")
        .attr("stroke", "#fff")
        .attr("stroke-width", 1.5)
        .style("cursor", "pointer")
        .on("mouseover", function (event, d) {
          tooltip.transition().duration(200).style("opacity", 1);
          tooltip
            .html(
              `
        <div><strong>${d.cardName}</strong></div>
        <div>${d.field.replace(/_/g, " ")}: <strong>${
                d.displayVal
              }</strong></div>
      `
            )
            .style("left", event.pageX + 10 + "px")
            .style("top", event.pageY - 28 + "px");

          d3.select(this)
            .transition()
            .duration(200)
            .attr("r", dotRadiusPx * 1.5)
            .attr("stroke-width", 2);
        })
        .on("mouseout", function () {
          tooltip.transition().duration(200).style("opacity", 0);

          d3.select(this)
            .transition()
            .duration(200)
            .attr("r", dotRadiusPx)
            .attr("stroke-width", 1.5);
        });

      // center title
      svg
        .append("text")
        .attr("x", 0)
        .attr("y", 0)
        .attr("text-anchor", "middle")
        .attr("fill", "#374151")
        .attr("font-size", "14px")
        .attr("font-weight", "700")
        .text("All Common Stats");

      // legend
      const legend = svg
        .append("g")
        .attr("transform", `translate(${-radius - 20}, ${-radius - 50})`);
      const card1Legend = legend.append("g");
      card1Legend
        .append("rect")
        .attr("x", 0)
        .attr("y", 0)
        .attr("width", 15)
        .attr("height", 15)
        .attr("fill", "#4F46E5")
        .attr("rx", 3);
      card1Legend
        .append("text")
        .attr("x", 25)
        .attr("y", 12)
        .attr("fill", "#374151")
        .attr("font-size", "12px")
        .attr("font-weight", "700")
        .text(selectedCard1?.name || "Card 1");
      const card2Legend = legend
        .append("g")
        .attr("transform", "translate(0,25)");
      card2Legend
        .append("rect")
        .attr("x", 0)
        .attr("y", 0)
        .attr("width", 15)
        .attr("height", 15)
        .attr("fill", "#DC2626")
        .attr("rx", 3);
      card2Legend
        .append("text")
        .attr("x", 25)
        .attr("y", 12)
        .attr("fill", "#374151")
        .attr("font-size", "12px")
        .attr("font-weight", "700")
        .text(selectedCard2?.name || "Card 2");

      legend
        .append("g")
        .attr("transform", "translate(0,60)")
        .append("text")
        .attr("x", 0)
        .attr("y", 0)
        .attr("fill", "#6B7280")
        .attr("font-size", "10px")
        .text(`Showing ${axes.length} common properties`);

      // Clean up tooltip when component unmounts
      return () => {
        tooltip.remove();
      };
    },
    [selectedCard1, selectedCard2]
  );
  useEffect(() => {
    if (chartType !== "radar") return;
    createRadarChart(radarData);
  }, [radarData, chartType, createRadarChart]);

  if (loading) return <div className="text-gray-700">Loading card data...</div>;
  if (error) return <div className="text-red-600">Error: {error}</div>;

  return (
    <div className="bg-white rounded-lg p-6 shadow-lg border border-gray-200">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        Card Comparison - Radar Chart
      </h1>

      <div className="text-sm text-gray-600 mb-4">
        Loaded {validCardData.length} cards, {availableCards.length} after
        filtering | Radar fields: {radarData.length}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Filter by Type
          </label>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {cardTypes.map((type) => (
              <option key={type} value={type} className="capitalize">
                {type}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Card 1
          </label>
          <select
            value={card1}
            onChange={(e) => setCard1(e.target.value)}
            className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select Card 1</option>
            {availableCards.map((card) => (
              <option key={`card1-${card.name}`} value={card.name}>
                {card.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Card 2
          </label>
          <select
            value={card2}
            onChange={(e) => setCard2(e.target.value)}
            className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="">Select Card 2</option>
            {availableCards.map((card) => (
              <option key={`card2-${card.name}`} value={card.name}>
                {card.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            onClick={() => {
              setCard1("");
              setCard2("");
            }}
            className="w-full bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-md transition-colors"
          >
            Clear Selection
          </button>
        </div>
      </div>

      {selectedCard1 && selectedCard2 && (
        <div className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-gray-50 rounded-lg p-4 border-2 border-blue-500">
              <div className="flex items-center space-x-4 mb-4">
                {selectedCard1.image && (
                  <img
                    src={selectedCard1.image}
                    alt={selectedCard1.name}
                    className="w-16 h-16 rounded-lg"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                )}
                <div>
                  <h3 className="text-xl font-bold text-gray-900">
                    {selectedCard1.name}
                  </h3>
                  <p className="text-gray-600 capitalize">
                    {selectedCard1.type}
                  </p>
                  <p className="text-yellow-600 flex">
                    Elixir: {selectedCard1.elixir}{" "}
                    <img
                      src={elixirIcon}
                      alt="Elixir Icon"
                      className="ml-2 w-6 h-6 rounded"
                    />{" "}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm text-gray-700">
                <div>
                  Win Rate:{" "}
                  <span className="text-green-600">
                    {selectedCard1.win_rate?.toFixed(2)}%
                  </span>
                </div>
                <div>
                  Usage Rate:{" "}
                  <span className="text-blue-600">
                    {selectedCard1.usage_rate?.toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 border-2 border-red-500">
              <div className="flex items-center space-x-4 mb-4">
                {selectedCard2.image && (
                  <img
                    src={selectedCard2.image}
                    alt={selectedCard2.name}
                    className="w-16 h-16 rounded-lg"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                )}
                <div>
                  <h3 className="text-xl font-bold text-gray-900">
                    {selectedCard2.name}
                  </h3>
                  <p className="text-gray-600 capitalize">
                    {selectedCard2.type}
                  </p>
                  <p className="text-yellow-600 flex">
                    Elixir: {selectedCard2.elixir}{" "}
                    <img
                      src={elixirIcon}
                      alt="Elixir Icon"
                      className="ml-2 w-6 h-6 rounded"
                    />{" "}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm text-gray-700">
                <div>
                  Win Rate:{" "}
                  <span className="text-green-600">
                    {selectedCard2.win_rate?.toFixed(2)}%
                  </span>
                </div>
                <div>
                  Usage Rate:{" "}
                  <span className="text-blue-600">
                    {selectedCard2.usage_rate?.toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {radarData.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">
                All Common Properties ({radarData.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-700">
                  <thead className="text-xs uppercase bg-gray-200 text-gray-700">
                    <tr>
                      <th className="px-4 py-3">Property</th>
                      <th className="px-4 py-3 text-blue-600">
                        {selectedCard1.name}
                      </th>
                      <th className="px-4 py-3 text-red-600">
                        {selectedCard2.name}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {radarData.map((stat, index) => (
                      <tr
                        key={stat.field}
                        className={`border-b border-gray-300 ${
                          index % 2 === 0 ? "bg-white" : "bg-gray-50"
                        }`}
                      >
                        <td className="px-4 py-3 font-medium capitalize">
                          {stat.field.replace(/_/g, " ")}
                        </td>
                        <td className="px-4 py-3 text-blue-700">
                          {stat.displayVal1}
                        </td>
                        <td className="px-4 py-3 text-red-700">
                          {stat.displayVal2}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
        {selectedCard1 && selectedCard2 ? (
          <div className="flex flex-col items-center">
            <div className="text-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">
                Radar Chart - All Common Properties
              </h3>
              <p className="text-gray-600 text-sm">
                Shows all {radarData.length} properties shared by both cards
              </p>
            </div>

            <div style={{ width: "100%", minHeight: 600 }}>
              <div ref={ref} className="w-full flex justify-center"></div>
            </div>

            <div className="mt-4 text-center text-gray-600 text-sm">
              <p>
                • Values are normalized per-property for fair comparison (0–1).
              </p>
              <p>
                • For categorical fields, each category is mapped to an ordinal
                position then scaled per-axis.
              </p>
            </div>
          </div>
        ) : (
          <div className="text-center text-gray-600 py-12">
            Please select two different cards to compare
          </div>
        )}
      </div>
    </div>
  );
}
