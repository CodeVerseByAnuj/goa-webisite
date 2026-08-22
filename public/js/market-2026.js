(function () {
  "use strict";

  function updateCount() {
    var el = document.getElementById("tourCount");
    var box = document.getElementById("tourContainer");
    if (!el || !box) return;
    el.textContent = String(box.querySelectorAll(".mk-card").length);
  }

  function bindFilters() {
    var search = document.getElementById("search");
    var price = document.getElementById("price");
    var days = document.getElementById("days");
    var priceValue = document.getElementById("priceValue");
    var typeEl = document.getElementById("marketType");
    var box = document.getElementById("tourContainer");
    var locs = document.querySelectorAll("input[name='location']");
    var timer;
    if (!search || !price || !days || !box || !typeEl) return;

    async function load() {
      var q = new URLSearchParams();
      q.append("type", typeEl.value || "");
      q.append("search", search.value || "");
      q.append("maxPrice", price.value || "250000");
      q.append("days", days.value || "");
      locs.forEach(function (l) { if (l.checked) q.append("location", l.value); });
      try {
        var res = await fetch("/api/market?" + q.toString());
        box.innerHTML = await res.text();
        updateCount();
      } catch (e) {
        console.log(e);
      }
    }

    search.addEventListener("keyup", function () {
      clearTimeout(timer);
      timer = setTimeout(load, 180);
    });
    price.addEventListener("input", function () {
      if (priceValue) priceValue.textContent = "₹" + Number(this.value).toLocaleString("en-IN");
      load();
    });
    days.addEventListener("change", load);
    locs.forEach(function (l) { l.addEventListener("change", load); });

    document.addEventListener("click", function (e) {
      if (e.target && e.target.id === "clearFilters") {
        search.value = "";
        price.value = "250000";
        if (priceValue) priceValue.textContent = "₹2,50,000";
        days.value = "";
        locs.forEach(function (l) { l.checked = false; });
        load();
      }
    });
  }

  function bindMobile() {
    var btn = document.getElementById("toggleFilters");
    var side = document.getElementById("tourSidebar");
    if (!btn || !side) return;
    btn.addEventListener("click", function () {
      side.classList.toggle("is-open");
      btn.innerHTML = side.classList.contains("is-open")
        ? '<i class="fa-solid fa-xmark"></i> Hide Filters'
        : '<i class="fa-solid fa-sliders"></i> Filters';
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    bindFilters();
    bindMobile();
    updateCount();
  });
})();
