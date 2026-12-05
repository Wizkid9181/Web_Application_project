// AI crop disease detection page
startPage("public", async profile => {
  const form = $("#detect-form")
  const preview = $("#preview")
  form.crop.innerHTML = options(DETECT_CROPS, param("crop") || "Potato")
  let photo = ""
  let isSample = false

  form.photo.addEventListener("change", async () => {
    const file = form.photo.files[0]
    if (!file) return
    try {
      photo = await compressImage(file)
      isSample = false
      preview.src = photo
      preview.hidden = false
    } catch (e) {
      $(".form-error", form).textContent = e.message
    }
  })

  $("#use-sample").addEventListener("click", () => {
    photo = sampleLeaf()
    isSample = true
    form.photo.value = ""
    preview.src = photo
    preview.hidden = false
  })

  form.addEventListener("submit", event => {
    event.preventDefault()
    busy(form, async () => {
      if (!photo) throw new Error("Add a leaf photo first, or use the sample leaf.")
      $("#result").innerHTML = loadingHtml("Checking the leaf…")
      const result = await analyseLeaf(form.crop.value, photo, isSample)
      await new Promise(r => setTimeout(r, 600)) // a short pause so the result does not flash
      let saved = null
      if (profile) saved = await saveScan(profile, result)
      showResult(result, saved)
      if (profile) loadHistory(profile)
    })
  })

  async function saveScan(profile, result) {
    const disease = result.healthy ? "Healthy leaf" : result.info.name
    const before = await must(db.rpc("get_outbreaks", { p_district: profile.district }))
    await must(db.from("detections").insert({ crop: result.crop, disease, confidence: result.confidence }))
    const after = await must(db.rpc("get_outbreaks", { p_district: profile.district }))
    const outbreak = after.find(o => o.disease === disease)
    const isNew = outbreak && !before.some(o => o.disease === disease)
    return { outbreak, isNew }
  }

  function showResult(result, saved) {
    const low = result.confidence < 70
    const bars = result.predictions.map(p => `
      <div class="bar-row"><span>${esc(p.name)}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${p.confidence}%"></span></span><b>${p.confidence}%</b></div>`).join("")
    let body
    if (result.healthy) {
      body = `<div class="result-top"><h2>Healthy leaf</h2><span class="conf">${result.confidence}%</span></div>
        <p>No disease signs were found. Keep checking your crop every few days.</p>`
    } else {
      const info = result.info
      const ask = new URLSearchParams({ crop: result.crop, from: "scan", disease: info.name })
      body = `<div class="result-top"><h2>${esc(info.name)}</h2><span class="conf${low ? " low" : ""}">${result.confidence}%</span></div>
        <span class="label">Likely disease on ${esc(result.crop)}</span>
        ${low ? '<p class="warn">The confidence is low. Ask an officer to check this before you spend money on treatment.</p>' : ""}
        <p><span class="label">Signs</span><br>${esc(info.signs)}</p>
        <div><span class="label">What to do now</span><ol class="steps-list">${info.treatment.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div>
        <p><span class="label">Prevention</span><br>${esc(info.prevention)}</p>
        <div class="btn-row">
          <a class="btn btn-primary" href="report-new.html?${ask}" id="ask-officer">Ask an officer about this</a>
          ${info.article ? `<a class="btn btn-quiet" href="library.html?id=${info.article}">Read more</a>` : ""}
        </div>`
    }
    let note = ""
    if (saved && saved.outbreak) {
      note = `<div class="warn"><span class="label">${saved.isNew ? "New outbreak warning" : "Outbreak in your district"}</span>
        <strong>${saved.outbreak.cases} cases of ${esc(saved.outbreak.disease)} in ${esc(saved.outbreak.district)} in the last 7 days.</strong>
        <span>${saved.isNew ? "Your scan started an automatic warning that all farmers in the district can now see." : "Farmers in your district can see this warning."}</span></div>`
    } else if (!profile) {
      note = `<p class="hint"><a href="login.html?next=detect.html">Sign in</a> to save your scans. Saved scans help warn other farmers about outbreaks.</p>`
    } else {
      note = `<p class="hint">Saved to your scan history.</p>`
    }
    $("#result").innerHTML = body + `<div><span class="label">Other possibilities</span>${bars}</div>` + note
    // Pass the photo to the report form without putting it in the address bar
    if (!result.healthy) sessionStorage.setItem("ks-scan-photo", photo)
  }

  async function loadHistory(profile) {
    const rows = await must(db.from("detections").select("*").eq("farmer_id", profile.id).order("created_at", { ascending: false }).limit(10))
    $("#history-section").hidden = rows.length === 0
    $("#history").innerHTML = rows.map(r => `<tr><td>${fmtDateTime(r.created_at)}</td><td>${esc(r.crop)}</td><td>${esc(r.disease)}</td><td>${r.confidence}%</td></tr>`).join("")
  }

  if (profile) loadHistory(profile)
})
