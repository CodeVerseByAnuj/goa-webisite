const form = document.getElementById("filterForm");

// Search
document.getElementById("search").addEventListener("keyup", function () {

    clearTimeout(window.timer);

    window.timer = setTimeout(() => {

        form.submit();

    }, 500);

});

// Price
document.getElementById("priceRange").addEventListener("change", () => {

    form.submit();

});

// Rating
document.querySelectorAll("input[name='rating']").forEach(item => {

    item.addEventListener("change", () => {

        form.submit();

    });

});

// Category
document.querySelectorAll("input[name='category']").forEach(item => {

    item.addEventListener("change", () => {

        form.submit();

    });

});