const fs = require("fs");
const path = require("path");
const siteSettings = require("./siteSettings");

const CACHE_FILE = path.join(__dirname, "google-reviews-cache.json");
const CACHE_MS = 6 * 60 * 60 * 1000; // 6 hours

function readCache() {
  try {
    const raw = fs.readFileSync(CACHE_FILE, "utf8");
    const data = JSON.parse(raw);
    if (data && data.fetchedAt && Date.now() - data.fetchedAt < CACHE_MS) {
      return data.reviews || [];
    }
  } catch (e) {}
  return null;
}

function writeCache(reviews) {
  try {
    fs.writeFileSync(
      CACHE_FILE,
      JSON.stringify({ fetchedAt: Date.now(), reviews }, null, 2),
      "utf8"
    );
  } catch (e) {}
}

function mapGoogleReviews(list) {
  return (list || []).slice(0, 6).map(function (r) {
    return {
      customer_name: r.author_name || "Google User",
      destination: r.relative_time_description || "Google Review",
      rating: Number(r.rating) || 5,
      review: r.text || "",
      image: r.profile_photo_url || "",
      source: "google"
    };
  });
}

async function fetchGoogleReviews() {
  siteSettings.applyRuntimeEnv();
  const cached = readCache();
  if (cached) return cached;

  const key = process.env.GOOGLE_PLACES_API_KEY;
  const placeId = process.env.GOOGLE_PLACE_ID;
  if (!key || !placeId) return [];

  const url =
    "https://maps.googleapis.com/maps/api/place/details/json" +
    "?place_id=" + encodeURIComponent(placeId) +
    "&fields=name,rating,user_ratings_total,reviews" +
    "&key=" + encodeURIComponent(key);

  const res = await fetch(url);
  const data = await res.json();
  if (!data || data.status !== "OK" || !data.result) {
    console.log("Google Places status:", data && data.status, data && data.error_message);
    return [];
  }

  const reviews = mapGoogleReviews(data.result.reviews || []);
  if (reviews.length) writeCache(reviews);
  return reviews;
}

async function getHomeReviews(dbReviews) {
  try {
    const google = await fetchGoogleReviews();
    if (google && google.length) return google;
  } catch (err) {
    console.log("Google reviews error:", err.message);
  }

  return (dbReviews || []).map(function (r) {
    return {
      customer_name: r.customer_name,
      destination: r.destination,
      rating: Number(r.rating) || 5,
      review: r.review,
      image: r.image ? "/uploads/" + r.image : "",
      source: "db"
    };
  });
}

module.exports = {
  fetchGoogleReviews,
  getHomeReviews
};
