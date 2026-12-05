// One forum question with its answers. Officer-verified answers come first, then the most helpful.
startPage("public", async profile => {
  const id = Number(param("id"))
  const root = $("#post")
  if (!id) { root.innerHTML = errorHtml("No question was chosen."); return }
  const canModerate = profile && profile.role === "admin"
  const canVerify = profile && (profile.role === "officer" || profile.role === "admin")

  async function load() {
    root.innerHTML = loadingHtml()
    const post = await must(db.from("forum_posts").select("*").eq("id", id).maybeSingle())
    if (!post) { root.innerHTML = errorHtml("This question was not found. It may have been deleted."); return }
    const answers = await must(db.from("forum_answers").select("*").eq("post_id", id))
    const votes = answers.length ? await must(db.from("answer_votes").select("answer_id, user_id").in("answer_id", answers.map(a => a.id))) : []
    const names = await loadNames([post.user_id, ...answers.map(a => a.user_id)])
    for (const a of answers) {
      a.votes = votes.filter(v => v.answer_id === a.id).length
      a.mine = profile && votes.some(v => v.answer_id === a.id && v.user_id === profile.id)
    }
    answers.sort((a, b) => (b.verified - a.verified) || (b.votes - a.votes) || (new Date(a.created_at) - new Date(b.created_at)))
    render(post, answers, names)
  }

  function byline(userId, when, names) {
    const u = names[userId]
    const badge = u && u.role === "officer" ? ' <span class="chip blue">Officer</span>' : ""
    return `<small class="hint">${esc(u ? u.name : "Farmer")}${u ? ", " + esc(u.district) : ""}${badge} · ${timeAgo(when)}</small>`
  }

  function render(post, answers, names) {
    const ownPost = profile && post.user_id === profile.id
    root.innerHTML = `
      <section class="card pad-lg">
        <span class="chip self-start">${esc(post.crop)}</span>
        <h1>${esc(post.title)}</h1>
        <p class="pre">${esc(post.body)}</p>
        ${byline(post.user_id, post.created_at, names)}
        ${ownPost || canModerate ? `<button class="link danger self-start" id="delete-post">Delete question</button>` : ""}
      </section>
      <section class="col">
        <h2>${answers.length} answer${answers.length === 1 ? "" : "s"}</h2>
        <div class="list">${answers.map(a => `
          <article class="card${a.verified ? " verified" : ""}" data-answer="${a.id}">
            ${a.verified ? `<span class="chip green self-start">${icon("check", 14)} Verified by an officer</span>` : ""}
            <p class="pre">${esc(a.body)}</p>
            ${byline(a.user_id, a.created_at, names)}
            <div class="btn-row">
              ${profile ? `<button class="btn btn-quiet btn-sm" data-vote aria-pressed="${a.mine}">Helpful (${a.votes})</button>` : `<span class="chip">Helpful: ${a.votes}</span>`}
              ${canVerify ? `<button class="link" data-verify="${a.verified ? "false" : "true"}">${a.verified ? "Remove verification" : "Mark as verified"}</button>` : ""}
              ${profile && (a.user_id === profile.id || canModerate) ? `<button class="link danger" data-delete>Delete</button>` : ""}
            </div>
          </article>`).join("") || emptyHtml("No answers yet.")}</div>
      </section>
      <section class="card">
        ${profile ? `<h2>Your answer</h2>
          <form id="answer-form" novalidate>
            <div class="field"><label for="answer">Share what you know</label><textarea id="answer" maxlength="3000"></textarea></div>
            <p class="err form-error" role="alert"></p>
            <button class="btn btn-primary self-start" type="submit">Post answer</button>
          </form>` : `<p class="note"><a href="login.html?next=${encodeURIComponent("forum-post.html?id=" + id)}">Sign in</a> to answer this question.</p>`}
      </section>`
    wire()
  }

  function wire() {
    const form = $("#answer-form")
    if (form) form.addEventListener("submit", e => { e.preventDefault(); busy(form, async () => {
      const body = $("#answer").value.trim()
      if (body.length < 5) throw new Error("Write an answer of at least 5 characters.")
      await must(db.from("forum_answers").insert({ post_id: id, body }))
      toast("Answer posted."); load()
    }) })
    const del = $("#delete-post")
    if (del) del.addEventListener("click", async () => {
      if (!confirm("Delete this question and all its answers?")) return
      try { await must(db.from("forum_posts").delete().eq("id", id)); location.href = "forum.html" } catch (e) { toast(e.message) }
    })
    $$("[data-answer]").forEach(card => {
      const answerId = Number(card.dataset.answer)
      const on = (sel, fn) => { const el = $(sel, card); if (el) el.addEventListener("click", () => fn(el).catch(e => toast(e.message))) }
      on("[data-vote]", async b => {
        if (b.getAttribute("aria-pressed") === "true") await must(db.from("answer_votes").delete().eq("answer_id", answerId).eq("user_id", profile.id))
        else await must(db.from("answer_votes").insert({ answer_id: answerId }))
        load()
      })
      on("[data-verify]", async b => {
        await must(db.rpc("verify_answer", { p_answer: answerId, p_verified: b.dataset.verify === "true" }))
        toast(b.dataset.verify === "true" ? "Answer marked as verified." : "Verification removed."); load()
      })
      on("[data-delete]", async () => {
        if (!confirm("Delete this answer?")) return
        await must(db.from("forum_answers").delete().eq("id", answerId)); toast("Answer deleted."); load()
      })
    })
  }

  await load()
})
