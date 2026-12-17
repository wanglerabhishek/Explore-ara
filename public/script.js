
const API_URL = "/api/places";

let allPlaces = [];
let selectedCategory = "all";

// CATEGORY NORMALIZE
function normalizeCategory(category) {
    return String(category || "")
        .trim()
        .toLowerCase();
}

// SAFE TEXT
function createTextElement(tag, text, className = "") {
    const element = document.createElement(tag);
    element.textContent = text || "";

    if (className) {
        element.className = className;
    }

    return element;
}

// IMAGE FALLBACK
function getPlaceImage(place) {
    const image = String(place.image_url || "").trim();

    if (image) {
        try {
            const url = new URL(image);

            if (
                url.protocol === "https:" ||
                url.protocol === "http:"
            ) {
                return image;
            }
        } catch (error) {
            console.warn("Invalid image URL:", image);
        }
    }

    return "images/default.svg";
}

// LOAD PLACES
async function loadPlaces() {
    const container = document.getElementById("placesContainer");

    if (!container) return;

    container.innerHTML = "<p>Loading places...</p>";

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Unable to load places");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Invalid API response");
        }

        allPlaces = data;
        displayPlaces();

    } catch (error) {
        console.error("Places loading error:", error);

        container.innerHTML =
            "<p>Places load nahi ho paaye. Server check karein.</p>";
    }
}

// DISPLAY PLACES
function displayPlaces() {
    const container = document.getElementById("placesContainer");

    if (!container) return;

    const searchInput = document.getElementById("searchInput");

    const search = searchInput
        ? searchInput.value.trim().toLowerCase()
        : "";

    container.innerHTML = "";

    const filteredPlaces = allPlaces.filter(place => {
        const category = normalizeCategory(place.category_name);

        const categoryMatch =
            selectedCategory === "all" ||
            category === normalizeCategory(selectedCategory);

        const searchableText = [
            place.name,
            place.description,
            place.location,
            place.category_name
        ].join(" ").toLowerCase();

        const searchMatch = searchableText.includes(search);

        return categoryMatch && searchMatch;
    });

    if (filteredPlaces.length === 0) {
        container.innerHTML =
            "<p>No places found in this category.</p>";
        return;
    }

    filteredPlaces.forEach(place => {
        const card = document.createElement("div");
        card.className = "card";

        // IMAGE
        const image = document.createElement("img");

        image.src = getPlaceImage(place);
        image.alt = place.name || "Place image";
        image.loading = "lazy";

        image.onerror = function () {
            this.onerror = null;
            this.src = "images/default.svg";
        };

        // CONTENT
        const content = document.createElement("div");
        content.className = "card-content";

        const category = createTextElement(
            "small",
            place.category_name || "Other"
        );

        const title = createTextElement(
            "h3",
            place.name || "Unnamed Place"
        );

        const description = createTextElement(
            "p",
            place.description || "Discover this destination in Ara."
        );

        const location = createTextElement(
            "p",
            "Location: " + (place.location || "Not available")
        );

        // DETAILS BUTTON
        const button = createTextElement(
            "button",
            "View Details →"
        );

        button.type = "button";

        button.addEventListener("click", () => {
            openPlace(place.id);
        });

        content.append(
            category,
            title,
            description,
            location,
            button
        );

        card.append(image, content);

        container.appendChild(card);
    });
}

// CATEGORY FILTER
function filterCategory(category) {
    selectedCategory = category || "all";

    displayPlaces();
}

// OPEN DETAILS PAGE
function openPlace(id) {
    const placeId = Number(id);

    if (!Number.isInteger(placeId) || placeId <= 0) {
        alert("Invalid place ID");
        return;
    }

    window.location.href =
        "place-details.html?id=" + encodeURIComponent(placeId);
}

// SEARCH
function setupSearch() {
    const searchInput = document.getElementById("searchInput");

    if (searchInput) {
        searchInput.addEventListener("input", displayPlaces);
    }
}

// INITIALIZE HOMEPAGE
document.addEventListener("DOMContentLoaded", () => {
    setupSearch();
    loadPlaces();
});
