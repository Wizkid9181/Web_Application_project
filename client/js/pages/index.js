// Home page
startPage("public", profile => {
  $$("[data-icon]").forEach(el => (el.innerHTML = icon(el.dataset.icon)))
  if (profile) {
    $("#hero-buttons").innerHTML = `
      <a class="btn btn-white" href="${HOME[profile.role]}">Go to my ${profile.role === "admin" ? "admin dashboard" : profile.role === "officer" ? "report queue" : "dashboard"}</a>
      <a class="btn btn-ghost" href="detect.html">Scan a leaf</a>`
  }
})
