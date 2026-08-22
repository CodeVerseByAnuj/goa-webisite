(function () {
  "use strict";

  function bindNavbarScroll() {
    var navbar = document.getElementById("navbar");
    if (!navbar) return;
    window.addEventListener("scroll", function () {
      if (window.scrollY > 50) navbar.classList.add("scrolled");
      else navbar.classList.remove("scrolled");
    });
  }

  function bindWishlist() {
    document.querySelectorAll(".travel-wishlist").forEach(function (button) {
      var icon = button.querySelector("i");
      var key = "wishlist_" + (button.getAttribute("data-tour-id") || button.dataset.tourId || Math.random());

      if (localStorage.getItem(key) === "active") {
        button.classList.add("active");
        if (icon) {
          icon.classList.remove("fa-regular");
          icon.classList.add("fa-solid");
        }
      }

      button.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        button.classList.toggle("active");
        if (button.classList.contains("active")) {
          if (icon) {
            icon.classList.remove("fa-regular");
            icon.classList.add("fa-solid");
          }
          localStorage.setItem(key, "active");
        } else {
          if (icon) {
            icon.classList.remove("fa-solid");
            icon.classList.add("fa-regular");
          }
          localStorage.removeItem(key);
        }
      });
    });
  }

  function updateCount() {
    var countEl = document.getElementById("tourCount");
    var container = document.getElementById("tourContainer");
    if (!countEl || !container) return;
    var cards = container.querySelectorAll(".travel-card").length;
    countEl.textContent = String(cards);
  }

  function bindFilters() {
    var search = document.getElementById("search");
    var price = document.getElementById("price");
    var days = document.querySelector("select[name='days']");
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
      query.append("maxPrice", price.value || "25000");
      query.append("days", days.value || "");
      selectedLocations.forEach(function (location) {
        query.append("location", location);
      });

      try {
        var response = await fetch("/api/tours?" + query.toString());
        var html = await response.text();
        tourContainer.innerHTML = html;
        bindWishlist();
        updateCount();
        bindClearFilters();
      } catch (err) {
        console.log("Tour filter error:", err);
      }
    }

    search.addEventListener("keyup", function () {
      clearTimeout(timer);
      timer = setTimeout(loadTours, 180);
    });

    price.addEventListener("input", function () {
      if (priceValue) priceValue.innerText = "₹" + this.value;
      loadTours();
    });

    days.addEventListener("change", loadTours);

    locations.forEach(function (location) {
      location.addEventListener("change", loadTours);
    });

    function bindClearFilters() {
      var clearBtn = document.getElementById("clearFilters");
      if (!clearBtn) return;
      clearBtn.addEventListener("click", function () {
        search.value = "";
        price.value = "25000";
        if (priceValue) priceValue.innerText = "₹25000";
        days.value = "";
        locations.forEach(function (el) {
          el.checked = false;
        });
        loadTours();
      });
    }

    bindClearFilters();

    document.addEventListener("click", function (e) {
      if (e.target && e.target.id === "clearFilters") {
        search.value = "";
        price.value = "25000";
        if (priceValue) priceValue.innerText = "₹25000";
        days.value = "";
        locations.forEach(function (el) {
          el.checked = false;
        });
        loadTours();
      }
    });
  }

  function bindSortPills() {
    var buttons = document.querySelectorAll(".sy-tours__sort button");
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) {
          b.classList.remove("travel-active-btn");
        });
        btn.classList.add("travel-active-btn");
      });
    });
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

  document.addEventListener("DOMContentLoaded", function () {
    bindNavbarScroll();
    bindWishlist();
    bindFilters();
    bindSortPills();
    bindMobileFilters();
    updateCount();
  });
})();
