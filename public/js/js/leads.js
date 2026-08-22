(function () {
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // Callback lead submit
  qsa(".callback-card").forEach(function (card) {
    var btn = qs(".callback-btn", card);
    var mobileInput = qs('input[type="text"], input[type="tel"]', card);
    var emailInput = qs('input[type="email"]', card);
    if (!btn || !mobileInput) return;

    btn.addEventListener("click", async function () {
      var mobile = (mobileInput.value || "").trim();
      var email = emailInput ? (emailInput.value || "").trim() : "";
      if (!/^[0-9+\-\s]{8,15}$/.test(mobile)) {
        alert("Please enter a valid mobile number");
        return;
      }

      btn.disabled = true;
      btn.textContent = "Sending...";

      try {
        var tourIdEl = document.getElementById("tourId");
        var tourNameEl = document.getElementById("tourName");
        var res = await fetch("/api/callback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mobile: mobile,
            email: email,
            tourId: tourIdEl ? tourIdEl.value : null,
            tourName: tourNameEl ? tourNameEl.value : null,
            source: "callback"
          })
        });
        var data = await res.json();
        if (data.success) {
          alert("Thanks! We will call you shortly.");
          mobileInput.value = "";
          if (emailInput) emailInput.value = "";
        } else {
          alert(data.message || "Could not submit. Try again.");
        }
      } catch (e) {
        alert("Network error. Please try WhatsApp.");
      } finally {
        btn.disabled = false;
        btn.textContent = "Get a Callback";
      }
    });
  });

  // WhatsApp enquiry with tour autofill
  function buildWhatsAppUrl() {
    var phone = (window.__SITE__ && window.__SITE__.whatsappNumber) || "";
    if (!phone) {
      if (window.__SITE__ && window.__SITE__.whatsappUrl) return window.__SITE__.whatsappUrl;
      return "";
    }
    var title = (document.getElementById("tourName") || {}).value || "Tour Package";
    var price = (document.getElementById("pricePerAdult") || {}).value || "";
    var start = (document.getElementById("startDate") || {}).value || "";
    var end = (document.getElementById("endDate") || {}).value || "";
    var brand = (window.__SITE__ && window.__SITE__.siteName) || "Swayogi Travels";
    var lines = [
      "Hello " + brand + ",",
      "I want to enquire about:",
      "Tour: " + title
    ];
    if (price) lines.push("Price: Rs " + price + " per adult");
    if (start) lines.push("Start Date: " + start);
    if (end) lines.push("End Date: " + end);
    lines.push("Please share availability and best offer.");
    return "https://wa.me/" + phone + "?text=" + encodeURIComponent(lines.join("\n"));
  }

  qsa("[data-whatsapp-enquiry], .tp-whatsapp-btn, #whatsappEnquiryBtn").forEach(function (el) {
    el.addEventListener("click", function (e) {
      e.preventDefault();
      var url = buildWhatsAppUrl();
      if (!url) return;
      window.open(url, "_blank");
    });
  });

  // Update float/default whatsapp if on tour page
  var floatLink = qs(".whatsapp-float");
  if (floatLink && document.getElementById("tourName")) {
    var built = buildWhatsAppUrl();
    if (built) floatLink.setAttribute("href", built);
    ["startDate", "endDate"].forEach(function (id) {
      var input = document.getElementById(id);
      if (input) {
        input.addEventListener("change", function () {
          floatLink.setAttribute("href", buildWhatsAppUrl());
        });
      }
    });
  }
})();
