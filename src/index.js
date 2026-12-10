
const BASE = "https://archive.org";

const COLLECTION_QUERY =
  "collection:prelinger AND mediatype:movies AND licenseurl:*publicdomain*";

const manifest = {
  id: "com.jhonnyrondon75.cinecalidadnuvio",
  version: "1.2.0",
  name: "CineCalidad Nuvio",
  description: "Películas clásicas con licencia de dominio público declarada.",
  types: ["movie"],
  idPrefixes: ["cc:ia-"],
  resources: ["catalog", "meta", "stream"],
  catalogs: [
    {
      type: "movie",
      id: "peliculas",
      name: "Cine clásico (dominio público)",
      pageSize: 20,
      extra: [{ name: "search" }, { name: "skip" }]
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
  return new Response(JSON.stringify(data), { status, headers });
}

function getLicense(metadata) {
  const value = metadata?.licenseurl || metadata?.rights || "";
  return Array.isArray(value) ? value.join(" ") : String(value);
}

function getTitle(metadata, fallback = "Película") {
  const value = metadata?.title || fallback;
  return Array.isArray(value) ? value[0] : String(value);
}

function getDescription(metadata) {
  const value = metadata?.description || "";
  return Array.isArray(value) ? value.join("\n") : String(value);
}

async function getMetadata(identifier) {
  const response = await fetch(
    `${BASE}/metadata/${encodeURIComponent(identifier)}`
  );

  if (!response.ok) throw new Error("No se pudo consultar Internet Archive");

  return response.json();
}

async function searchArchive(search, skip) {
  const params = new URLSearchParams();

  let query = COLLECTION_QUERY;

  if (search) {
    const safeSearch = search.replace(/[+\-&|!(){}\[\]^"~*?:\\/]/g, " ");
    query += ` AND title:("${safeSearch}")`;
  }

  params.set("q", query);
  params.append("fl[]", "identifier");
  params.append("fl[]", "title");
  params.append("fl[]", "year");
  params.append("fl[]", "description");
  params.append("fl[]", "licenseurl");
  params.set("rows", "20");
  params.set("page", String(Math.floor(skip / 20) + 1));
  params.set("output", "json");
  params.set("sort[]", "downloads desc");

  const response = await fetch(
    `${BASE}/advancedsearch.php?${params.toString()}`
  );

  if (!response.ok) throw new Error("Error buscando películas");

  const data = await response.json();
  return data.response?.docs || [];
}

function makeMeta(identifier, metadata) {
  const title = getTitle(metadata, identifier);

  return {
    id: `cc:ia-${identifier}`,
    type: "movie",
    name: title,
    description: getDescription(metadata),
    poster: `${BASE}/services/img/${encodeURIComponent(identifier)}`,
    background: `${BASE}/services/img/${encodeURIComponent(identifier)}`,
    releaseInfo: String(metadata?.year || ""),
    genres: Array.isArray(metadata?.subject)
      ? metadata.subject.slice(0, 8)
      : [],
    links: [
      {
        name: "Internet Archive",
        category: "website",
        url: `${BASE}/details/${encodeURIComponent(identifier)}`
      },
      {
        name: "Licencia declarada",
        category: "other",
        url: getLicense(metadata)
      }
    ]
  };
}

async function getStream(identifier) {
  const data = await getMetadata(identifier);
  const metadata = data.metadata || {};

  const license = getLicense(metadata).toLowerCase();

  if (!license.includes("publicdomain")) {
    return [];
  }

  const files = data.files || [];

  const videos = files.filter(file =>
    file.name &&
    file.name.toLowerCase().endsWith(".mp4") &&
    !file.name.includes("__ia_thumb")
  );

  videos.sort((a, b) => {
    const score = file =>
      (file.name.includes("_512kb") ? 3 : 0) +
      (file.source === "derivative" ? 2 : 0) +
      (file.format === "MPEG4" ? 1 : 0);

    return score(b) - score(a);
  });

  if (!videos.length) return [];

  const file = videos[0];
  const videoUrl =
    `${BASE}/download/${encodeURIComponent(identifier)}/${file.name
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;

  return [{
    name: "Internet Archive",
    title: getTitle(metadata, identifier),
    url: videoUrl,
    behaviorHints: {
      filename: file.name
    }
  }];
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
      .map(part => decodeURIComponent(part));

    if (parts.length) {
      parts[parts.length - 1] =
        parts[parts.length - 1].replace(/\.json$/, "");
    }

    if (url.pathname === "/manifest.json") {
      return json(manifest);
    }

    // CATÁLOGO
    if (parts[0] === "catalog" &&
        parts[1] === "movie" &&
        parts[2] === "peliculas") {
      try {
        const search = (url.searchParams.get("search") || "").trim();
        const skip = Math.max(
          0,
          parseInt(url.searchParams.get("skip") || "0", 10) || 0
        );

        const docs = await searchArchive(search, skip);

        const metas = docs
          .filter(item => item.identifier)
          .map(item => ({
            id: `cc:ia-${item.identifier}`,
            type: "movie",
            name: item.title || item.identifier,
            description: item.description || "",
            releaseInfo: String(item.year || ""),
            poster: `${BASE}/services/img/${encodeURIComponent(item.identifier)}`
          }));

        return json({ metas });
      } catch (error) {
        return json({ metas: [], error: error.message }, 502);
      }
    }

    // FICHA DE PELÍCULA
    if (parts[0] === "meta" &&
        parts[1] === "movie" &&
        parts[2]?.startsWith("cc:ia-")) {
      try {
        const identifier = parts[2].slice("cc:ia-".length);
        const data = await getMetadata(identifier);
        const metadata = data.metadata || {};

        if (!getLicense(metadata).toLowerCase().includes("publicdomain")) {
          return json({ meta: null });
        }

        return json({
          meta: makeMeta(identifier, metadata)
        });
      } catch (error) {
        return json({ meta: null, error: error.message }, 502);
      }
    }

    // REPRODUCCIÓN
    if (parts[0] === "stream" &&
        parts[1] === "movie" &&
        parts[2]?.startsWith("cc:ia-")) {
      try {
        const identifier = parts[2].slice("cc:ia-".length);
        const streams = await getStream(identifier);
        return json({ streams });
      } catch (error) {
        return json({ streams: [], error: error.message }, 502);
      }
    }

    return json({ error: "Recurso no encontrado" }, 404);
  }
};
