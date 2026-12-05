// Crop calendar
startPage("public", () => {
  const select = $("#crop")
  select.innerHTML = options(Object.keys(CALENDAR), param("crop") || "Potato")
  const month = new Date().getMonth() + 1
  const show = () => {
    const info = CALENDAR[select.value]
    const now = info.acts.filter(([, months]) => months.includes(month)).map(([name]) => name)
    $("#calendar").innerHTML = `
      <div class="section-head wrap"><h2>${esc(select.value)}</h2><span class="chip green">${esc(info.season)} season</span></div>
      <p class="${now.length ? "" : "note"}">${now.length ? "<strong>This month:</strong> " + esc(now.join(", ")) : "Nothing to do for this crop this month."}</p>
      <div class="act"><span></span><div class="months">${MONTHS.map((m, i) => `<span class="${i + 1 === month ? "now" : ""}">${m}</span>`).join("")}</div></div>
      ${info.acts.map(([name, months]) => `
        <div class="act"><span><strong>${esc(name)}</strong><small>${months.map(m => MONTHS[m - 1]).join(", ")}</small></span>
          <div class="cal-cells">${MONTHS.map((_, i) => `<i class="${months.includes(i + 1) ? "on" : ""}${i + 1 === month && months.includes(i + 1) ? " cur" : ""}"></i>`).join("")}</div></div>`).join("")}
      <div class="btn-row"><a class="btn btn-quiet btn-sm" href="fertiliser.html?crop=${encodeURIComponent(select.value)}">Fertiliser plan for ${esc(select.value)}</a></div>`
  }
  select.addEventListener("change", show)
  show()
})
