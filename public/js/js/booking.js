
// BOOKING.JS - PART 1


const bookingModal = document.getElementById("bookingModal");
const openBookingBtn = document.getElementById("bookNowBtn");
const closeBookingBtn = document.getElementById("closeModal");

const roomsContainer = document.getElementById("roomsContainer");
const addRoomBtn = document.getElementById("addRoom");

const totalPrice = document.getElementById("totalPrice");
const travellerCount = document.getElementById("travellerCount");

const bookingBasePrice = Number(
    document.getElementById("pricePerAdult").value
);

let roomCount = 1;

const maxRooms = 4;



// OPEN MODAL


if (openBookingBtn) {

    openBookingBtn.addEventListener("click", () => {

        bookingModal.classList.add("active");

    });

}



// CLOSE MODAL

if (closeBookingBtn) {

    closeBookingBtn.addEventListener("click", () => {

        bookingModal.classList.remove("active");

    });

}



// CLOSE WHEN CLICK OUTSIDE


window.addEventListener("click", (e) => {

    if (e.target === bookingModal) {

        bookingModal.classList.remove("active");

    }

});



// COUNTER FUNCTION


function attachCounterEvents(room) {

    const travellerBoxes = room.querySelectorAll(".traveller-box");

    travellerBoxes.forEach(box => {

        const plus = box.querySelector(".plus");

        const minus = box.querySelector(".minus");

        const input = box.querySelector("input");

        const label = box.querySelector("p").innerText.trim();




        // PLUS


        plus.addEventListener("click", () => {

            let value = Number(input.value);

            value++;

            input.value = value;

            updatePrice();

        });




        // MINUS


        minus.addEventListener("click", () => {

            let value = Number(input.value);

            if (label === "Adult") {

                if (value > 2) {

                    value--;

                    input.value = value;

                    updatePrice();

                }

            }

            else {

                if (value > 0) {

                    value--;

                    input.value = value;

                    updatePrice();

                }

            }

        });

    });

}



// ===============================
// FIRST ROOM
// ===============================

const firstRoom = document.querySelector(".room");

if (firstRoom) {

    attachCounterEvents(firstRoom);

}

// ======================================
// BOOKING.JS - PART 2
// ADD / REMOVE ROOM
// ======================================


// ==========================
// UPDATE ROOM NUMBERS
// ==========================

function updateRoomNumbers() {

    const rooms = document.querySelectorAll(".room");

    roomCount = rooms.length;

    rooms.forEach((room, index) => {

        room.querySelector(".room-title").innerText =
            `Room ${index + 1}`;

    });

}



// ==========================
// CREATE ROOM
// ==========================

function createRoom(roomNumber) {

    const room = document.createElement("div");

    room.className = "room";

    room.innerHTML = `

<div class="room-header">

<h4 class="room-title">
Room ${roomNumber}
</h4>

<button
type="button"
class="remove-room">

Remove

</button>

</div>

<div class="traveller-grid">


<div class="traveller-box">

<p>Adult</p>

<div class="counter">

<button
type="button"
class="minus">

-

</button>

<input
type="text"
value="2"
readonly>

<button
type="button"
class="plus">

+

</button>

</div>

</div>



<div class="traveller-box">

<p>Child</p>

<div class="counter">

<button
type="button"
class="minus">

-

</button>

<input
type="text"
value="0"
readonly>

<button
type="button"
class="plus">

+

</button>

</div>

</div>



<div class="traveller-box">

<p>Without Bed</p>

<div class="counter">

<button
type="button"
class="minus">

-

</button>

<input
type="text"
value="0"
readonly>

<button
type="button"
class="plus">

+

</button>

</div>

</div>



<div class="traveller-box">

<p>Infant</p>

<div class="counter">

<button
type="button"
class="minus">

-

</button>

<input
type="text"
value="0"
readonly>

<button
type="button"
class="plus">

+

</button>

</div>

</div>

</div>

`;



    // Counter attach

    attachCounterEvents(room);



    // Remove Room

    room.querySelector(".remove-room")
        .addEventListener("click", () => {

            room.remove();

            updateRoomNumbers();

            updatePrice();

        });

    return room;

}



// ==========================
// ADD ROOM
// ==========================

if (addRoomBtn) {

    addRoomBtn.addEventListener("click", () => {

        if (roomCount >= maxRooms) {

            alert("Maximum 4 Rooms Allowed");

            return;

        }

        roomCount++;

        const room = createRoom(roomCount);

        roomsContainer.appendChild(room);

        updatePrice();

    });

}



// ==========================
// FIRST ROOM REMOVE BUTTON
// ==========================

const firstRoomRemove = document.querySelector(".remove-room");

if (firstRoomRemove) {

    firstRoomRemove.style.display = "none";

}

// ======================================
// BOOKING.JS - PART 3
// PRICE CALCULATION
// ======================================


// ==========================
// UPDATE PRICE
// ==========================

function updatePrice() {

    let totalAdults = 0;

    let totalChildren = 0;

    let totalWithoutBed = 0;

    let totalInfants = 0;



    document.querySelectorAll(".room").forEach(room => {

        const boxes = room.querySelectorAll(".traveller-box");

        totalAdults += Number(
            boxes[0].querySelector("input").value
        );

        totalChildren += Number(
            boxes[1].querySelector("input").value
        );

        totalWithoutBed += Number(
            boxes[2].querySelector("input").value
        );

        totalInfants += Number(
            boxes[3].querySelector("input").value
        );

    });




    // ==========================
    // PRICE RULES
    // ==========================

    const adultPrice = bookingBasePrice;

    const childPrice = bookingBasePrice * 0.75;

    const withoutBedPrice = bookingBasePrice * 0.50;

    const infantPrice = 0;



    const total =

        (totalAdults * adultPrice)

        + (totalChildren * childPrice)

        + (totalWithoutBed * withoutBedPrice)

        + (totalInfants * infantPrice);

    if (totalPrice) {
        totalPrice.innerText = total.toLocaleString("en-IN");
    }

    document.getElementById("hiddenPrice").value = total;

    const travellers =
        totalAdults +
        totalChildren +
        totalWithoutBed +
        totalInfants;

    var totalTravellersEl = document.getElementById("totalTravellers");
    if (totalTravellersEl) totalTravellersEl.value = travellers;

    if (travellerCount) {
        travellerCount.innerText = travellers;
    }

    window.bookingData = {
        adults: totalAdults,
        children: totalChildren,
        withoutBed: totalWithoutBed,
        infants: totalInfants,
        totalTravellers: travellers,
        totalPrice: total
    };

}

(function bindBookingSubmitOnce() {
    var form = document.getElementById("bookingForm");
    if (!form || form.dataset.paymentBound === "1") return;
    form.dataset.paymentBound = "1";

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        updatePrice();

        var payload = {
            tourId: (document.getElementById("tourId") || {}).value,
            tourName: (document.getElementById("tourName") || {}).value,
            joiningPoint: (document.getElementById("joiningPoint") || {}).value,
            travelDate: (document.getElementById("travelDate") || {}).value,
            adults: form.querySelector('input[name="adults"]') ? form.querySelector('input[name="adults"]').value : 2,
            children: form.querySelector('input[name="children"]') ? form.querySelector('input[name="children"]').value : 0,
            withoutBed: form.querySelector('input[name="withoutBed"]') ? form.querySelector('input[name="withoutBed"]').value : 0,
            infants: form.querySelector('input[name="infants"]') ? form.querySelector('input[name="infants"]').value : 0,
            totalTravellers: (document.getElementById("totalTravellers") || {}).value,
            totalPrice: (document.getElementById("hiddenPrice") || {}).value,
            mobile: (document.getElementById("mobile") || {}).value,
            email: (document.getElementById("email") || {}).value
        };

        var submitBtn = form.querySelector(".book-online");
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = "Processing...";
        }

        fetch("/api/booking/create-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        })
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (!data.success) {
                    alert(data.message || "Booking failed");
                    return;
                }

                if (data.offline) {
                    alert("Booking confirmed: " + data.bookingId + "\nOur team will contact you soon.");
                    window.location.href = "/tour";
                    return;
                }

                if (typeof Razorpay === "undefined") {
                    alert("Payment script not loaded. Booking ID: " + data.bookingId);
                    return;
                }

                var rzp = new Razorpay({
                    key: data.key,
                    amount: data.amount,
                    currency: data.currency || "INR",
                    name: "Swayogi Travels",
                    description: payload.tourName || "Tour Booking",
                    order_id: data.orderId,
                    prefill: data.prefill || {},
                    handler: function (response) {
                        fetch("/api/booking/verify-payment", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                bookingId: data.bookingId,
                                razorpay_order_id: response.razorpay_order_id,
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_signature: response.razorpay_signature
                            })
                        })
                            .then(function (vr) { return vr.json(); })
                            .then(function (v) {
                                if (v.success) {
                                    alert("Payment successful!\nBooking ID: " + data.bookingId);
                                    window.location.href = "/tour";
                                } else {
                                    alert(v.message || "Payment verification failed");
                                }
                            })
                            .catch(function () {
                                alert("Payment done but verification failed. Save Booking ID: " + data.bookingId);
                            });
                    }
                });
                rzp.open();
            })
            .catch(function () {
                alert("Network error while creating booking");
            })
            .finally(function () {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "Book Online";
                }
            });
    });
})();



// ==========================
// INITIAL PRICE
// ==========================

updatePrice();





