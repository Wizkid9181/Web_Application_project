// Fertiliser calculator page (works without signing in; nothing is saved)
startPage("public", () => {
  const form = $("#fert-form")
  form.crop.innerHTML = options(CROPS, param("crop") || "Rice (Aman)")

  function calculate() {
    const size = parseFloat(form.size.value)
    $(".form-error", form).textContent = ""
    if (!(size > 0 && size <= 10000)) {
      $(".form-error", form).textContent = "Enter a land size between 0.1 and 10000."
      $("#result").hidden = true
      return
    }
    const crop = form.crop.value
    const unit = form.unit.value
    const rows = fertiliserPlan(crop, size, unit)
    $("#result").hidden = false
    $("#result").innerHTML = `
      <div class="section-head wrap"><h2>${esc(crop)} on ${size} ${esc(UNIT_NAME[unit].toLowerCase())}</h2>
        <span class="chip green">Total ${kg(rows.reduce((s, r) => s + r.total, 0))}</span></div>
      <div class="scroll-x"><table class="fert">
        <thead><tr><th>Fertiliser</th><th>Total</th><th>When to apply</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td><strong>${esc(r.fertiliser)}</strong></td><td>${kg(r.total)}</td>
          <td><ul class="plain-list">${r.doses.map(d => `<li>${kg(d.amount)} ${esc(d.when)}</li>`).join("")}</ul></td></tr>`).join("")}</tbody>
      </table></div>
      <p class="hint">Sample rates for this project. Check them against the BARC Fertilizer Recommendation Guide or your officer before use.</p>`
  }

  form.addEventListener("submit", event => {
    event.preventDefault()
    calculate()
  })
  form.addEventListener("change", calculate)
  calculate()
})
