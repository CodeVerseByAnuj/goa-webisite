// Gallery thumbnails
document.querySelectorAll(".tp-thumb").forEach(function (thumb) {
    thumb.addEventListener("click", function () {
        var main = document.getElementById("tpMainImage");
        if (main && thumb.getAttribute("data-full")) {
            main.src = thumb.getAttribute("data-full");
        }
    });
});

// Legacy accordion itinerary (older markup)
document.querySelectorAll(".day-header").forEach(function (header) {
    header.addEventListener("click", function () {
        header.parentElement.classList.toggle("active");
    });
});

document.querySelectorAll(".day-btn").forEach(function (button) {
    button.addEventListener("click", function () {
        var dayButtons = document.querySelectorAll(".day-btn");
        var dayCards = document.querySelectorAll(".day-card");
        var dayIndex = button.getAttribute("data-day");

        dayButtons.forEach(function (btn) { btn.classList.remove("active"); });
        dayCards.forEach(function (card) { card.classList.remove("active"); });
        button.classList.add("active");
        if (dayCards[dayIndex]) dayCards[dayIndex].classList.add("active");
    });
});

var detailsBtn = document.getElementById("detailsBtn");
var locationBtn = document.getElementById("locationBtn");
var reviewsBtn = document.getElementById("reviewsBtn");
var detailsSection = document.getElementById("detailsSection");
var locationSection = document.getElementById("locationSection");
var reviewsSection = document.getElementById("reviewsSection");

function removeActiveButtons() {
    if (!detailsBtn) return;
    detailsBtn.classList.remove("active");
    locationBtn.classList.remove("active");
    reviewsBtn.classList.remove("active");
}

if (detailsBtn) {
    detailsBtn.addEventListener("click", function () {
        removeActiveButtons();
        detailsBtn.classList.add("active");
        detailsSection.style.display = "block";
        locationSection.style.display = "none";
        reviewsSection.style.display = "none";
    });

    locationBtn.addEventListener("click", function () {
        removeActiveButtons();
        locationBtn.classList.add("active");
        detailsSection.style.display = "none";
        locationSection.style.display = "block";
        reviewsSection.style.display = "none";
    });

    reviewsBtn.addEventListener("click", function () {
        removeActiveButtons();
        reviewsBtn.classList.add("active");
        detailsSection.style.display = "none";
        locationSection.style.display = "none";
        reviewsSection.style.display = "block";
    });
}
