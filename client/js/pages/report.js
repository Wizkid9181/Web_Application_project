// One report: details, progress, the officer's question and advice, and the actions each
// role may take. The database functions (officer_answer, farmer_feedback, ...) check the
// rules again, so hiding a button here is only for convenience, not for security.
const STEPS = ["Submitted", "Under review", "Answered", "Closed"]

startPage(["farmer", "officer", "admin"], async profile => {
  const id = Number(param("id"))
  const root = $("#report")
  const notice = sessionStorage.getItem("ks-notice")
  if (notice) { $("#notice").textContent = notice; $("#notice").hidden = false; sessionStorage.removeItem("ks-notice") }
  if (!id) { root.innerHTML = errorHtml("No report was chosen."); return }

  async function load() {
    root.innerHTML = loadingHtml()
    const r = await must(db.from("reports").select("*").eq("id", id).maybeSingle())
    if (!r) { root.innerHTML = errorHtml("Report not found, or you do not have access to it."); return }
    const names = await loadNames([r.farmer_id, r.officer_id])
    let groupName = ""
    if (r.group_id) {
      const g = await must(db.from("farmer_groups").select("name").eq("id", r.group_id).maybeSingle())
      groupName = g ? g.name : ""
    }
    render(r, names, groupName)
  }

  function render(r, names, groupName) {
    const farmer = names[r.farmer_id], officer = names[r.officer_id]
    const isOwner = r.farmer_id === profile.id
    const step = r.status === "More information needed" ? 1 : STEPS.indexOf(r.status)
    const photo = safePhoto(r.photo)

    let html = `
      <div class="head-row">
        <div class="page-head"><span class="label">KS-${r.id} · sent ${fmtDateTime(r.created_at)}</span>
          <h1>${esc(r.crop)}: ${esc(r.problem_type)}</h1></div>
        ${statusChip(r.status)}
      </div>
      <div class="stepper" aria-label="Progress">${STEPS.map((s, i) => `
        <div class="step${i <= step ? " done" : ""}${i === step ? " now" : ""}"><span class="dot">${i <= step ? icon("check", 16) : ""}</span>${s}</div>`).join("")}</div>
      <div class="cols">
        <div class="col">
          <section class="card summary">
            <div class="photo">${photo ? `<img src="${photo}" alt="Photo of the crop problem">` : "No photo"}</div>
            <div class="col tight">
              <span class="label">What the farmer sees</span><p class="pre">${esc(r.description)}</p>
              <div class="chips">
                ${r.affected_area ? `<span class="chip">Area: ${esc(r.affected_area)}</span>` : ""}
                <span class="chip">${esc([r.upazila, r.district].filter(Boolean).join(", "))}</span>
                ${groupName ? `<span class="chip blue">Group: ${esc(groupName)}</span>` : ""}
              </div>
            </div>
          </section>`

    if (r.question) {
      html += `<section class="card${r.status === "More information needed" ? " danger" : ""}">
        <span class="label">Question from ${esc(officer ? officer.name : "the officer")}</span><p class="pre">${esc(r.question)}</p>
        ${r.farmer_reply ? `<span class="label">Farmer's answer</span><p class="pre">${esc(r.farmer_reply)}</p>` : ""}
        ${r.status === "More information needed" && isOwner ? `
          <form id="reply-form" novalidate>
            <div class="field"><label for="reply">Your answer</label><textarea id="reply" class="short" maxlength="1000" required></textarea></div>
            <p class="err form-error" role="alert"></p>
            <button class="btn btn-primary self-start" type="submit">Send answer</button>
          </form>` : ""}
      </section>`
    }

    if (r.diagnosis) {
      html += `<section class="card advice">
        <div class="advice-head"><strong>${esc(r.diagnosis)}</strong><span>Advice from ${esc(officer ? officer.name : "the officer")}, ${fmtDate(r.answered_at)}</span></div>
        <div class="advice-body">
          <div><span class="label">What to do</span><p class="pre">${esc(r.actions)}</p></div>
          ${r.prevention ? `<div><span class="label">Prevention</span><p class="pre">${esc(r.prevention)}</p></div>` : ""}
        </div></section>`
    }

    if (r.status === "Answered" && isOwner) {
      html += `<section class="card"><h2>Did the advice help?</h2>
        <form id="feedback-form" novalidate>
          <div class="field"><span class="legend">Rate the advice</span>
            <div class="rate" role="group" aria-label="Rating">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-rate="${n}" aria-pressed="false">${n}</button>`).join("")}</div></div>
          <label class="check"><input type="checkbox" id="solved"> The problem is solved</label>
          <p class="err form-error" role="alert"></p>
          <button class="btn btn-primary self-start" type="submit">Send feedback and close</button>
        </form></section>`
    }
    if (r.status === "Closed" && r.rating) {
      html += `<section class="card"><span class="label">Farmer's feedback</span>
        <p>Rated ${r.rating} out of 5. ${r.solved ? "The problem is solved." : "The problem is not solved yet."}</p></section>`
    }
    html += `</div><div class="col">`

    // Side panel: who and what can be done next
    html += `<section class="card"><span class="label">Farmer</span><strong>${esc(farmer ? farmer.name : "Farmer")}</strong>
      ${officer ? `<span class="label">Officer</span><strong>${esc(officer.name)}</strong>` : `<span class="note">No officer has taken this report yet.</span>`}
      <span class="label">Last update</span><span>${fmtDateTime(r.updated_at)}</span></section>`

    if (profile.role === "officer") html += officerPanel(r)
    if (isOwner && r.status === "Submitted") {
      html += `<section class="card"><h2>Change your report</h2>
        <p class="note">You can edit or delete it until an officer starts working on it.</p>
        <div class="btn-row"><button class="btn btn-quiet btn-sm" id="edit">Edit description</button>
        <button class="btn btn-danger btn-sm" id="delete">Delete report</button></div>
        <form id="edit-form" hidden novalidate>
          <div class="field"><label for="edit-text">Description</label><textarea id="edit-text" maxlength="2000">${esc(r.description)}</textarea></div>
          <p class="err form-error" role="alert"></p>
          <button class="btn btn-primary btn-sm self-start" type="submit">Save</button>
        </form></section>`
    } else if (profile.role === "admin") {
      html += `<section class="card"><h2>Moderation</h2><button class="btn btn-danger btn-sm self-start" id="delete">Delete report</button></section>`
    }
    html += `</div></div>`
    root.innerHTML = html
    wire(r)
  }

  function officerPanel(r) {
    if (r.status === "Closed") return ""
    if (r.status === "Answered") return `<section class="card"><p class="note">You answered this report. The farmer can now rate the advice.</p></section>`
    const take = r.status === "Submitted" ? `<button class="btn btn-primary" id="take">Start review</button>` : ""
    return `<section class="card"><h2>Officer actions</h2>${take}
      <form id="ask-form" novalidate>
        <div class="field"><label for="question">Ask the farmer a question</label><textarea id="question" class="short" maxlength="1000"></textarea></div>
        <p class="err form-error" role="alert"></p>
        <button class="btn btn-quiet btn-sm self-start" type="submit">Send question</button>
      </form>
      <form id="answer-form" novalidate>
        <h2>Send advice</h2>
        <div class="field"><label for="diagnosis">Diagnosis</label><input id="diagnosis" maxlength="500" placeholder="e.g. Late blight"></div>
        <div class="field"><label for="actions">What the farmer should do</label><textarea id="actions" maxlength="2000"></textarea></div>
        <div class="field"><label for="prevention">Prevention <span class="hint">(optional)</span></label><textarea id="prevention" class="short" maxlength="2000"></textarea></div>
        <p class="err form-error" role="alert"></p>
        <button class="btn btn-primary self-start" type="submit">Send advice</button>
      </form></section>`
  }

  function wire(r) {
    const done = message => { toast(message); load() }
    const on = (sel, ev, fn) => { const el = $(sel); if (el) el.addEventListener(ev, fn) }

    on("#take", "click", async () => {
      try { await must(db.rpc("officer_review", { p_id: r.id })); done("You are now reviewing this report.") } catch (e) { toast(e.message) }
    })
    on("#ask-form", "submit", e => { e.preventDefault(); busy(e.target, async () => {
      const q = $("#question").value.trim()
      if (q.length < 5) throw new Error("Write your question.")
      await must(db.rpc("officer_ask", { p_id: r.id, p_question: q })); done("Question sent to the farmer.")
    }) })
    on("#answer-form", "submit", e => { e.preventDefault(); busy(e.target, async () => {
      const d = $("#diagnosis").value.trim(), a = $("#actions").value.trim()
      if (d.length < 3 || a.length < 5) throw new Error("Write the diagnosis and what the farmer should do.")
      await must(db.rpc("officer_answer", { p_id: r.id, p_diagnosis: d, p_actions: a, p_prevention: $("#prevention").value.trim() }))
      done("Advice sent to the farmer.")
    }) })
    on("#reply-form", "submit", e => { e.preventDefault(); busy(e.target, async () => {
      const text = $("#reply").value.trim()
      if (text.length < 2) throw new Error("Write your answer.")
      await must(db.rpc("farmer_reply", { p_id: r.id, p_reply: text })); done("Your answer was sent to the officer.")
    }) })

    let rating = 0
    $$("[data-rate]").forEach(b => b.addEventListener("click", () => {
      rating = Number(b.dataset.rate)
      $$("[data-rate]").forEach(x => x.setAttribute("aria-pressed", String(x === b)))
    }))
    on("#feedback-form", "submit", e => { e.preventDefault(); busy(e.target, async () => {
      if (!rating) throw new Error("Choose a rating from 1 to 5.")
      await must(db.rpc("farmer_feedback", { p_id: r.id, p_rating: rating, p_solved: $("#solved").checked }))
      done("Thank you for your feedback.")
    }) })

    on("#edit", "click", () => ($("#edit-form").hidden = false))
    on("#edit-form", "submit", e => { e.preventDefault(); busy(e.target, async () => {
      const text = $("#edit-text").value.trim()
      if (text.length < 10) throw new Error("Describe the problem in at least 10 characters.")
      const rows = await must(db.from("reports").update({ description: text }).eq("id", r.id).select("id"))
      if (!rows.length) throw new Error("This report can no longer be changed.")
      done("Report updated.")
    }) })
    on("#delete", "click", async () => {
      if (!confirm("Delete report KS-" + r.id + "? This cannot be undone.")) return
      try {
        const rows = await must(db.from("reports").delete().eq("id", r.id).select("id"))
        if (!rows.length) throw new Error("This report can no longer be deleted.")
        sessionStorage.setItem("ks-notice", "Report KS-" + r.id + " was deleted.")
        location.href = profile.role === "admin" ? "admin.html#reports" : "reports.html"
      } catch (e) { toast(e.message) }
    })
  }

  await load()
})
