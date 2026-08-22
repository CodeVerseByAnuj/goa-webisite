const toggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");
const closeBtn = document.getElementById("closeSidebar");

toggle.onclick = () => {
  sidebar.classList.add("active");
};

closeBtn.onclick = () => {
  sidebar.classList.remove("active");
};


function openModal() {
  document.getElementById("categoryModal").style.display = "flex";
}

function closeModal() {
  document.getElementById("categoryModal").style.display = "none";
}

// close when clicking outside
window.onclick = function (e) {
  let modal = document.getElementById("categoryModal");
  if (e.target === modal) {
    modal.style.display = "none";
  }
}


function openEditModal(id, name) {
  document.getElementById("editModal").style.display = "flex";

  document.getElementById("editId").value = id;
  document.getElementById("editName").value = name;
}

function closeEditModal() {
  document.getElementById("editModal").style.display = "none";
}


function openModal() {
  document.getElementById("locationModal").style.display = "flex";
}

function closeModal() {
  document.getElementById("locationModal").style.display = "none";
}

function openEditModal(id, name) {
  document.getElementById("editModal").style.display = "flex";
  document.getElementById("editId").value = id;
  document.getElementById("editName").value = name;
}

function closeEditModal() {
  document.getElementById("editModal").style.display = "none";
}



function toggleStatus(id, btn) {
  fetch(`/admin/location/toggle-status/${id}`, { method: "POST" })
  .then(res => res.json())
  .then(() => {

    let row = btn.closest("tr");
    let statusTd = row.querySelector(".status-text");

    if (btn.innerText === "Disable") {
      btn.innerText = "Enable";
      btn.classList.remove("disable-btn");
      btn.classList.add("enable-btn");

      statusTd.innerText = "Disable";
      statusTd.classList.remove("active-status");
      statusTd.classList.add("inactive-status");

    } else {
      btn.innerText = "Disable";
      btn.classList.remove("enable-btn");
      btn.classList.add("disable-btn");

      statusTd.innerText = "Enable";
      statusTd.classList.remove("inactive-status");
      statusTd.classList.add("active-status");
    }

  });
}









