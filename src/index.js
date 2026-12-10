
const MOVIES = [
  {
    id: "cc:big-buck-bunny",
    type: "movie",
    name: "Big Buck Bunny",
    year: "2008",
    description: "Una divertida aventura animada."
  },
  {
    id: "cc:sintel",
    type: "movie",
    name: "Sintel",
    year: "2010",
    description: "Una aventura fantástica de animación."
  },
  {
    id: "cc:tears-of-steel",
    type: "movie",
    name: "Tears of Steel",
    year: "2012",
    description: "Una historia de ciencia ficción."
  }
];

const manifest = {
  id: "com.jhonnyrondon75.cinecalidadnuvio",
  version: "1.0.0",
  name: "CineCalidad Nuvio",
  description: "Catálogo de películas y series de fuentes abiertas.",
  types: ["movie", "series"],
  idPrefixes: ["cc:"],
  resources: ["catalog", "meta", "stream"],
  catalogs: [
    {
      type: "movie",
      id: "peliculas",
      name: "Películas",
      extra: [{ name: "search" }]
    },
    {
      type: "series",
      id: "series",
      name: "Series",
      extra: [{ name: "search" }]
    }
  ]
};

const response = (data) => new Response(
  JSON.stringify(data),
  {
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    }
  }
);

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.split("/").filter(Boolean);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS"
        }
      });
    }

    if (url.pathname === "/manifest.json") {
      return response(manifest);
    }

    if (path[0] === "catalog") {
      const type = path[1];
      const catalog = path[2];

      if (type === "movie" && catalog === "peliculas") {
        const query = url.searchParams.get("search");
        const items = MOVIES.filter(movie =>
          !query || movie.name.toLowerCase().includes(query.toLowerCase())
        );

        return response({
          metas: items.map(movie => ({
            id: movie.id,
            type: "movie",
            name: movie.name,
            releaseInfo: movie.year
          }))
        });
      }

      if (type === "series" && catalog === "series") {
        return response({ metas: [] });
      }
    }

    if (path[0] === "meta") {
      const movie = MOVIES.find(item => item.id === path[2]);

      if (movie) {
        return response({
          meta: {
            ...movie,
            releaseInfo: movie.year
          }
        });
      }
    }

    if (path[0] === "stream") {
      return response({ streams: [] });
    }

    return response({ error: "No encontrado" });
  }
};
