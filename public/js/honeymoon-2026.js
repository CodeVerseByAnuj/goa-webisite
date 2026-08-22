(function () {
  "use strict";

  function updateCount() {
    var countEl = document.getElementById("tourCount");
    var container = document.getElementById("tourContainer");
    if (!countEl || !container) return;
    countEl.textContent = String(container.querySelectorAll(".hm-card").length);
  }

  function bindFilters() {
    var search = document.getElementById("search");
    var price = document.getElementById("price");
    var days = document.getElementById("days") || document.querySelector("select[name='days']");
    var priceValue = document.getElementById("priceValue");
    var tourContainer = document.getElementById("tourContainer");
    var locations = document.querySelectorAll("input[name='location']");
    var timer;

    if (!search || !price || !days || !tourContainer) return;

    async function loadTours() {
      var selectedLocations = [];
      locations.forEach(function (location) {
        if (location.checked) selectedLocations.push(location.value);
      });

      var query = new URLSearchParams();
      query.append("search", search.value || "");
      query.append("maxPrice", price.value || "250000");
      query.append("days", days.value || "");
      selectedLocations.forEach(function (location) {
        query.append("location", location);
      });

      try {
        var response = await fetch("/api/honeymoon?" + query.toString());
        var html = await response.text();
        tourContainer.innerHTML = html;
        updateCount();
      } catch (err) {
        console.log("Honeymoon filter error:", err);
      }
    }

    search.addEventListener("keyup", function () {
      clearTimeout(timer);
      timer = setTimeout(loadTours, 180);
    });

    price.addEventListener("input", function () {
      if (priceValue) {
        priceValue.innerText = "₹" + Number(this.value).toLocaleString("en-IN");
      }
      loadTours();
    });

    days.addEventListener("change", loadTours);

    locations.forEach(function (location) {
      location.addEventListener("change", loadTours);
    });

    document.addEventListener("click", function (e) {
      if (e.target && e.target.id === "clearFilters") {
        search.value = "";
        price.value = "250000";
        if (priceValue) priceValue.innerText = "₹2,50,000";
        days.value = "";
        locations.forEach(function (el) {
          el.checked = false;
        });
        loadTours();
      }
    });

    // Destination cards -> check matching location filter
    document.querySelectorAll(".hm-dest-card").forEach(function (card) {
      card.addEventListener("click", function (e) {
        var id = card.getAttribute("data-location-id");
        if (!id) return;
        e.preventDefault();
        locations.forEach(function (el) {
          el.checked = String(el.value) === String(id);
        });
        var packages = document.getElementById("hmPackages");
        if (packages) packages.scrollIntoView({ behavior: "smooth", block: "start" });
        loadTours();
      });
    });

    window.__hmLoadTours = loadTours;
  }

  function bindMobileFilters() {
    var toggle = document.getElementById("toggleFilters");
    var sidebar = document.getElementById("tourSidebar");
    if (!toggle || !sidebar) return;
    toggle.addEventListener("click", function () {
      sidebar.classList.toggle("is-open");
      toggle.innerHTML = sidebar.classList.contains("is-open")
        ? '<i class="fa-solid fa-xmark"></i> Hide Filters'
        : '<i class="fa-solid fa-sliders"></i> Filters';
    });
  }

  function bindNavbarScroll() {
    var navbar = document.getElementById("navbar");
    if (!navbar) return;
    window.addEventListener("scroll", function () {
      if (window.scrollY > 50) navbar.classList.add("scrolled");
      else navbar.classList.remove("scrolled");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindNavbarScroll();
    bindFilters();
    bindMobileFilters();
    updateCount();
  });
})();
