// Forum: list of questions. Anyone can read; signed-in users can ask and answer.
startPage("public", async () => {
  let crop = ""
  $("#crops").innerHTML = ["All", ...FORUM_CROPS].map(c => `<button class="pill" type="button" data-crop="${c === "All" ? "" : esc(c)}" aria-pressed="${c === "All"}">${esc(c)}</button>`).join("")
  const search = $("#search")
  let posts = [], counts = {}, names = {}

  async function load() {
    $("#posts").innerHTML = loadingHtml()
    posts = await must(db.from("forum_posts").select("*").order("created_at", { ascending: false }).limit(300))
    const answers = posts.length ? await must(db.from("forum_answers").select("post_id, verified").in("post_id", posts.map(p => p.id))) : []
    counts = {}
    for (const a of answers) {
      counts[a.post_id] = counts[a.post_id] || { n: 0, verified: false }
      counts[a.post_id].n++
      if (a.verified) counts[a.post_id].verified = true
    }
    names = await loadNames(posts.map(p => p.user_id))
    render()
  }

  function render() {
    const q = search.value.trim().toLowerCase()
    const rows = posts.filter(p => (!crop || p.crop === crop) && (!q || (p.title + " " + p.body).toLowerCase().includes(q)))
    $("#posts").innerHTML = rows.length ? rows.map(p => {
      const c = counts[p.id] || { n: 0 }
      const who = names[p.user_id]
      return `<a class="row" href="forum-post.html?id=${p.id}"><span class="thumb">${icon("chat")}</span>
        <span class="row-main"><strong>${esc(p.title)}</strong>
          <small>${esc(p.crop)} · ${esc(who ? who.name : "Farmer")} · ${timeAgo(p.created_at)}</small></span>
        <span class="chips">${c.verified ? '<span class="chip green">Officer verified</span>' : ""}<span class="chip">${c.n} answer${c.n === 1 ? "" : "s"}</span></span></a>`
    }).join("") : emptyHtml(posts.length ? "No questions match. Try another crop or word." : "No questions yet. Be the first to ask.")
  }

  $("#crops").addEventListener("click", e => {
    const b = e.target.closest("[data-crop]")
    if (!b) return
    crop = b.dataset.crop
    $$("[data-crop]").forEach(x => x.setAttribute("aria-pressed", String(x === b)))
    render()
  })
  search.addEventListener("input", render)
  await load()
})
