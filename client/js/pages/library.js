// Crop library: common diseases, pests and nutrient problems. One page shows the list or one article.
startPage("public", () => {
  const root = $("#library")
  const article = LIBRARY.find(a => a.id === param("id"))
  if (article) {
    document.title = article.title + " · KrishiSheba"
    root.innerHTML = `
      <a class="back" href="library.html">Back to the library</a>
      <article class="card pad-lg medium">
        <div class="chips"><span class="chip green">${esc(article.crop)}</span><span class="chip">${esc(article.type)}</span></div>
        <h1>${esc(article.title)}</h1>
        ${[["Signs to look for", article.symptoms], ["Cause", article.cause], ["What to do", article.treatment], ["Prevention", article.prevention]]
          .map(([h, t]) => `<div><span class="label">${h}</span><p>${esc(t)}</p></div>`).join("")}
        <div class="btn-row"><a class="btn btn-primary" href="detect.html">Scan a leaf</a><a class="btn btn-quiet" href="report-new.html">Ask an officer</a></div>
      </article>`
    return
  }
  root.innerHTML = `
    <div class="page-head"><h1>Crop library</h1><p>Learn to recognise common problems early, and what to do about them.</p></div>
    <div class="filters" style="margin-top:16px">
      <div class="field"><label for="crop">Crop</label><select id="crop"><option value="">All crops</option>${options([...new Set(LIBRARY.map(a => a.crop))])}</select></div>
      <div class="field"><label for="type">Type</label><select id="type"><option value="">All types</option>${options([...new Set(LIBRARY.map(a => a.type))])}</select></div>
    </div>
    <div class="cards" id="cards" style="margin-top:16px"></div>`
  const show = () => {
    const crop = $("#crop").value, type = $("#type").value
    const list = LIBRARY.filter(a => (!crop || a.crop === crop) && (!type || a.type === type))
    $("#cards").innerHTML = list.map(a => `<a class="feature" href="library.html?id=${a.id}">
      <span class="chips"><span class="chip green">${esc(a.crop)}</span><span class="chip">${esc(a.type)}</span></span>
      <strong>${esc(a.title)}</strong><small>${esc(a.symptoms)}</small></a>`).join("") || emptyHtml("Nothing matches these filters.")
  }
  $("#crop").addEventListener("change", show)
  $("#type").addEventListener("change", show)
  show()
})
