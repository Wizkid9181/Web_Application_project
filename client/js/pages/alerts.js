// Weather, disease risk, outbreak warnings and officer alerts
startPage("public", async profile => {
  const select = $("#district")
  select.innerHTML = options(DISTRICTS, param("district") || (profile ? profile.district : "Bogura"))
  const canPost = profile && (profile.role === "officer" || profile.role === "admin")

  async function show() {
    const district = select.value
    // Live forecast from our server; the sample forecast is used if the weather service is down
    let days, live = true
    try {
      days = (await api("weather?district=" + encodeURIComponent(district))).days
    } catch (e) {
      days = forecast(district)
      live = false
    }
    $("#weather-source").textContent = live
      ? "Live forecast from Open-Meteo, updated every 30 minutes."
      : "The live forecast is not available right now, so sample values are shown."
    $("#weather").innerHTML = days.map(w => `
      <div class="wx-day"><span class="wx-label">${w.label}</span><span class="wx-icon">${icon(w.icon, 28)}</span>
        <b>${w.max}° / ${w.min}°</b><small>${esc(w.sky)}</small><small>Humidity ${w.hum}%</small><small>Rain ${w.rain}%</small></div>`).join("")
    $("#risks").innerHTML = risks(days).map(r => `
      <div class="risk"><span class="chip ${r.level === "High" ? "red" : r.level === "Medium" ? "amber" : "green"}">${r.level}</span>
        <div class="row-main"><strong>${esc(r.disease)} (${esc(r.crop)})</strong>
          <small>${r.days ? `${r.days} of 5 days have ${esc(r.why)}. ${esc(r.advice)}` : "The weather this week does not favour it."}</small></div></div>`).join("")

    $("#outbreaks").innerHTML = loadingHtml()
    $("#alert-list").innerHTML = loadingHtml()
    const today = new Date().toISOString().slice(0, 10)
    const [outbreaks, alerts] = await Promise.all([
      must(db.rpc("get_outbreaks", { p_district: district })),
      must(db.from("alerts").select("*").eq("district", district).gte("valid_until", today).order("created_at", { ascending: false })),
    ])
    $("#outbreaks").innerHTML = outbreaks.map(outbreakCard).join("")
    $("#alert-list").innerHTML = alerts.length
      ? alerts.map(a => {
          const mine = profile && (a.officer_id === profile.id || profile.role === "admin")
          return alertCard(a).replace(/<\/div>$/, mine ? `<button class="link danger self-start" data-delete="${a.id}">Remove this alert</button></div>` : "</div>")
        }).join("")
      : emptyHtml("No active alerts from officers for " + district + ".")
  }

  $("#alert-list").addEventListener("click", async event => {
    const id = event.target.dataset.delete
    if (!id || !confirm("Remove this alert?")) return
    try {
      await must(db.from("alerts").delete().eq("id", id))
      toast("Alert removed.")
      show()
    } catch (e) { toast(e.message) }
  })

  if (canPost) {
    const form = $("#alert-form")
    $("#post-alert").hidden = false
    form.alert_type.innerHTML = options(ALERT_TYPES)
    form.district.innerHTML = options(DISTRICTS, profile.district)
    if (profile.role === "officer") form.district.disabled = true // officers post for their own district
    const week = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
    form.valid_until.value = week
    form.valid_until.min = new Date().toISOString().slice(0, 10)
    form.addEventListener("submit", event => {
      event.preventDefault()
      busy(form, async () => {
        const title = form.title.value.trim(), advice = form.advice.value.trim()
        if (title.length < 5) throw new Error("Write a title of at least 5 characters.")
        if (advice.length < 10) throw new Error("Write the advice for farmers (at least 10 characters).")
        if (!form.valid_until.value) throw new Error("Choose the last day this alert is valid.")
        await must(db.from("alerts").insert({ alert_type: form.alert_type.value, title, advice,
          district: profile.role === "officer" ? profile.district : form.district.value, valid_until: form.valid_until.value }))
        form.title.value = ""
        form.advice.value = ""
        toast("Alert posted.")
        select.value = profile.role === "officer" ? profile.district : form.district.value
        show()
      })
    })
  }

  select.addEventListener("change", show)
  await show()
})
