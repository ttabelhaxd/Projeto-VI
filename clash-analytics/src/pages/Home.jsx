// src/pages/Home.jsx
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";

export default function Home() {
  const [currentStat, setCurrentStat] = useState(0);

  const stats = [
    {
      value: "10+",
      label: "Arenas Analyzed",
      color: "from-blue-500 to-cyan-500",
    },
    {
      value: "1M+",
      label: "Processed Matches",
      color: "from-green-500 to-emerald-500",
    },
    {
      value: "Season 8",
      label: "All Data",
      color: "from-orange-500 to-red-500",
    },
  ];

  const features = [
    {
      icon: "👑",
      title: "Crown Distribution",
      description:
        "Analyze the distribution of wins for 1, 2 or 3 crowns in each arena",
      path: "/crowns-arena",
      gradient: "from-yellow-400 to-orange-500",
    },
    {
      icon: "📊",
      title: "Arena Statistics",
      description:
        "Average match length and game volume by arena level",
      path: "/arena-stats",
      gradient: "from-blue-500 to-purple-600",
    },
    {
      icon: "⚡",
      title: "Deck Performance",
      description:
        "Compare win rates of popular decks across different arenas",
      path: "/deck-winrate",
      gradient: "from-green-500 to-teal-600",
    },
    {
      icon: "📈",
      title: "Card Statistics",
      description: "Compare diferent cards and their usage rates",
      path: "/card-userate",
      gradient: "from-pink-500 to-rose-600",
    },
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStat((prev) => (prev + 1) % stats.length);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 text-white">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-black/40 z-0"></div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/50 via-transparent to-transparent z-0"></div>

        <div className="relative z-10 container mx-auto px-6 py-24">
          <div className="text-center">
            <h1 className="text-6xl md:text-8xl font-bold mb-6 bg-gradient-to-r from-blue-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
              Clash Analytics
            </h1>

            <p className="text-xl md:text-2xl text-gray-300 mb-8 max-w-3xl mx-auto leading-relaxed">
              Discover deep insights into Clash Royale arenas.
              <span className="block text-blue-300 font-semibold">
                Advanced crown analysis, duration and performance
              </span>
            </p>

            {/* Animated Stats */}
            <div className="flex justify-center items-center gap-8 mb-12">
              {stats.map((stat, index) => (
                <div
                  key={index}
                  className={`text-center transform transition-all duration-500 ${
                    index === currentStat
                      ? "scale-110 opacity-100"
                      : "scale-90 opacity-40"
                  }`}
                >
                  <div
                    className={`text-3xl font-bold bg-gradient-to-r ${stat.color} bg-clip-text text-transparent`}
                  >
                    {stat.value}
                  </div>
                  <div className="text-sm text-gray-400 mt-1">{stat.label}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/crowns-arena"
                className="px-8 py-4 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-xl font-semibold text-lg hover:from-blue-500 hover:to-cyan-500 transform hover:scale-105 transition-all duration-300 shadow-lg shadow-blue-500/25"
              >
                Start Exploring
              </Link>
              <a
                className="px-8 py-4 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl font-semibold text-lg hover:bg-white/20 transform hover:scale-105 transition-all duration-300"
                href="https://www.kaggle.com/datasets/bwandowando/clash-royale-season-18-dec-0320-dataset"
              >
                Dataset
              </a>
            </div>
          </div>
        </div>

        {/* Animated Background Elements */}
        <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
      </div>

      {/* Features Section */}
      <div className="relative z-10 container mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">
            Tools to{" "}
            <span className="bg-gradient-to-r from-green-400 to-cyan-400 bg-clip-text text-transparent">
              Analise
            </span>
          </h2>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto">
            Explore detailed metrics and valuable insights to improve your
            strategy
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-20">
          {features.map((feature, index) => (
            <Link
              key={index}
              to={feature.path}
              className="group relative bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-6 hover:bg-white/10 hover:border-white/20 transform hover:scale-105 transition-all duration-500 hover:shadow-2xl"
            >
              {/* Gradient Border Effect */}
              <div
                className={`absolute inset-0 bg-gradient-to-r ${feature.gradient} rounded-2xl opacity-0 group-hover:opacity-10 transition-opacity duration-500`}
              ></div>

              <div className="relative z-10">
                <div className="text-4xl mb-4 transform group-hover:scale-110 transition-transform duration-300">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold mb-3 text-white group-hover:text-transparent group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-gray-300 bg-clip-text">
                  {feature.title}
                </h3>
                <p className="text-gray-400 text-sm leading-relaxed">
                  {feature.description}
                </p>
                <div className="mt-4 text-blue-400 font-semibold text-sm flex items-center gap-2 group-hover:gap-3 transition-all duration-300">
                  Explore
                  <span className="transform group-hover:translate-x-1 transition-transform duration-300">
                    →
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>

      </div>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-black/20 backdrop-blur-sm">
        <div className="container mx-auto px-6 py-8">
          <div className="mb-8 text-center">
            <p>Developed by Abel Teixeira & José Marques</p>
            <div className="flex justify-center mt-4">
              <table>
                <tr>
                  <td align="center" className="">
                    <a href="https://github.com/ttabelhaxd">
                      <img
                        src="https://avatars0.githubusercontent.com/ttabelhaxd?v=3"
                        width="150px;"
                        alt="Abel"
                      />
                      <br />
                      <sub>
                        <b>Abel Teixeira</b>
                        <br />
                        <i>113655</i>
                      </sub>
                    </a>
                    <hr />
                    <br />
                  </td>
                  <td align="center">
                    <a href="https://github.com/Jose-Pedro-Ferreira-Marques">
                      <img
                        src="https://avatars0.githubusercontent.com/Jose-Pedro-Ferreira-Marques?v=3"
                        width="150px;"
                        alt="Pequeno Zé"
                      />
                      <br />
                      <sub>
                        <b>José Marques</b>
                        <br />
                        <i>114321</i>
                      </sub>
                    </a>
                    <hr />
                    <br />
                  </td>
                </tr>
              </table>
            </div>
          </div>
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-4 md:mb-0">
              <div className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                Clash Analytics
              </div>
              <p className="text-gray-400 text-sm mt-2">
                Advanced Data Analysis for Clash Royale
              </p>
            </div>
            <div className="flex gap-6 mr-32">
              <a
                href="https://github.com/ttabelhaxd/Projeto-VI"
                className="text-gray-400 hover:text-white transition-colors duration-300"
              >
                GitHub
              </a>
            </div>
          </div>
          <div className="text-center md:text-left mt-6 pt-6 border-t border-white/10">
            <p className="text-gray-500 text-sm">
              © 2025 Visualização de Informação. Not affiliated with Supercell.
              Data provided for educational purposes.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
