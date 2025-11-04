// src/hooks/useClashData.js
import { useEffect, useState } from "react";
import * as d3 from "d3";

export default function useClashData(type = "players") {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    let filePath;

    switch(type) {
      case "cardSummary":
        filePath = "data/processed/card_summary.json";
        break;
      case "cardDetails":
        filePath = "data/processed/card_details.json";
        break;
      case "cardSummaryArena":
        filePath = "data/processed/card_summary_per_arena.json";
        break;
      case "crownsummary":
        filePath = "data/processed/crown_diff_per_arena.json";
        break;
      case "arenaStats":
        filePath = "data/processed/daily_stats.json";
        break;
      default:
        filePath = "data/processed/players_sample.csv";
    }

    const fetchData = async () => {
      try {
        if (filePath.endsWith(".json")) {
          const res = await fetch(filePath);
          const json = await res.json();
          setData(json);
        } else if (filePath.endsWith(".csv")) {
          const csv = await d3.csv(filePath);
          setData(csv);
        }
        setLoading(false);
      } catch (err) {
        setError(err.message);
        setLoading(false);
      }
    };

    fetchData();
  }, [type]);

  return { data, loading, error };
}
