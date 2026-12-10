
const MOVIES = [
  {
    id: "cc:big-buck-bunny",
    type: "movie",
    name: "Big Buck Bunny",
    year: "2008",
    description: "Cortometraje animado de Blender Foundation.",
    url: "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    filename: "Big-Buck-Bunny.mp4"
  },
  {
    id: "cc:sintel",
    type: "movie",
    name: "Sintel",
    year: "2010",
    description: "Cortometraje fantástico de Blender Foundation.",
    url: "https://storage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    filename: "Sintel.mp4"
  },
  {
    id: "cc:tears-of-steel",
    type: "movie",
    name: "Tears of Steel",
    year: "2012",
    description: "Cortometraje de ciencia ficción de Blender Foundation.",
    url: "https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    filename: "Tears-of-Steel.mp4"
  }
];

const manifest = {
  id: "com.jhonnyrondon75.cinecalidadnuvio",
  version: "1.1.0",
  name: "CineCalidad Nuvio",
  description: "Catálogo de películas de prueba y fuentes abiertas autorizadas.",
  types: ["movie", "series"],
  idPrefixes: ["cc:"],
  resources: ["catalog", "meta", "stream"],
  catalogs: [
    {
      type: "movie",
      id: "peliculas",
      name: "Películas de prueba",
      pageSize: 20,
      extra: [
        { name: "search" },
        { name: "skip" }
      ]
    },
    {
      type: "series",
      id: "series",
      name: "Series",
      pageSize: 20,
      extra: [
        { name: "search" },
        { name: "skip" }
      ]
    }
  ]
};

const headers = {
  "Content-Type": "application/json; charset=utf-8",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "public, max-age=300"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers
  });
}

function decode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== "GET") {
      return json({ error: "Método no permitido" }, 405);
    }

    const url = new URL(request.url);

    const parts = url.pathname
      .split("/")
      .filter(Boolean)
      .map(decode);

    if (parts.length > 0) {
      parts[parts.length - 1] =
        parts[parts.length - 1].replace(/\.json$/, "");
    }

    if (url.pathname === "/manifest.json") {
      return json(manifest);
    }

    // CATÁLOGO
    if (parts[0] === "catalog" && parts.length >= 3) {
      const type = parts[1];
      const catalogId = parts[2];

      const search = (
        url.searchParams.get("search") || ""
      ).trim().toLowerCase();

      const skip = Math.max(
        0,
        parseInt(url.searchParams.get("skip") || "0", 10) || 0
      );

      if (type === "movie" && catalogId === "peliculas") {
        const matches = MOVIES.filter(movie =>
          !search || movie.name.toLowerCase().includes(search)
        );

        const metas = matches
          .slice(skip, skip + 20)
          .map(movie => ({
            id: movie.id,
            type: movie.type,
            name: movie.name,
            description: movie.description,
            releaseInfo: movie.year
          }));

        return json({ metas });
      }

      if (type === "series" && catalogId === "series") {
        return json({ metas: [] });
      }

      return json({ metas: [] });
    }

    // INFORMACIÓN DE PELÍCULA
    if (parts[0] === "meta" && parts.length >= 3) {
      const movie = parts[1] === "movie"
        ? MOVIES.find(item => item.id === parts[2])
        : null;

      if (!movie) {
        return json({ meta: null });
      }

      return json({
        meta: {
          id: movie.id,
          type: movie.type,
          name: movie.name,
          description: movie.description,
          releaseInfo: movie.year,
          genres: ["Animación", "Cortometraje"],
          links: [
            {
              name: "Blender Open Movies",
              category: "official",
              url: "https://studio.blender.org/films/"
            }
          ]
        }
      });
    }

    // REPRODUCCIÓN
    if (parts[0] === "stream" && parts.length >= 3) {
      const movie = parts[1] === "movie"
        ? MOVIES.find(item => item.id === parts[2])
        : null;

      if (!movie) {
        return json({ streams: [] });
      }

      return json({
        streams: [
          {
            name: "Fuente abierta",
            title: movie.name,
            url: movie.url,
            behaviorHints: {
              filename: movie.filename
            }
          }
        ]
      });
    }

    return json({
      error: "Recurso no encontrado"
    }, 404);
  }
};
