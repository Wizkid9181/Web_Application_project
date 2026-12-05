// One farmer group: members and their permissions, the group's reports, and owner tools
startPage(["farmer", "admin"], async profile => {
  const id = Number(param("id"))
  const root = $("#group")
  if (!id) { root.innerHTML = errorHtml("No group was chosen."); return }

  async function load() {
    root.innerHTML = loadingHtml()
    const group = await must(db.from("farmer_groups").select("*").eq("id", id).maybeSingle())
    if (!group) { root.innerHTML = errorHtml("Group not found, or you are not a member."); return }
    const [members, reports] = await Promise.all([
      must(db.rpc("group_member_list", { p_group: id })),
      must(db.from("reports").select("id, crop, problem_type, status, created_at, farmer_id").eq("group_id", id).order("created_at", { ascending: false })),
    ])
    const names = await loadNames(reports.map(r => r.farmer_id))
    render(group, members, reports, names)
  }

  function render(group, members, reports, names) {
    const isOwner = group.owner_id === profile.id
    const me = members.find(m => m.user_id === profile.id)
    const yes = v => (v ? icon("check", 18) : "—")
    root.innerHTML = `
      <div class="head-row">
        <div class="page-head"><h1>${esc(group.name)}</h1><p>${esc(group.district)} · ${members.length} member${members.length === 1 ? "" : "s"}</p></div>
        <div class="btn-row">
          ${me && me.can_create ? `<a class="btn btn-primary" href="report-new.html?group=${id}">Send a group report</a>` : ""}
          ${me && !isOwner ? `<button class="btn btn-quiet" id="leave">Leave group</button>` : ""}
        </div>
      </div>
      <div class="cols">
        <div class="col">
          <section class="card">
            <h2>Members</h2>
            <div class="scroll-x"><table>
              <thead><tr><th>Name</th><th>Mobile</th><th>Send reports</th><th>Edit reports</th>${isOwner ? "<th></th>" : ""}</tr></thead>
              <tbody>${members.map(m => `<tr data-user="${m.user_id}">
                <td><strong>${esc(m.name)}</strong>${m.is_owner ? ' <span class="chip green">Owner</span>' : ""}</td>
                <td>${esc(m.mobile)}</td>
                ${isOwner && !m.is_owner
                  ? `<td><input type="checkbox" data-perm="create" aria-label="${esc(m.name)} can send reports"${m.can_create ? " checked" : ""}></td>
                     <td><input type="checkbox" data-perm="update" aria-label="${esc(m.name)} can edit reports"${m.can_update ? " checked" : ""}></td>
                     <td><button class="link danger" data-remove>Remove</button></td>`
                  : `<td>${yes(m.can_create)}</td><td>${yes(m.can_update)}</td>${isOwner ? "<td></td>" : ""}`}
              </tr>`).join("")}</tbody>
            </table></div>
          </section>
          <section class="col"><h2>Group reports</h2>
            <div class="list">${reports.length ? reports.map(r => reportRow(r, names)).join("") : emptyHtml("No group reports yet.")}</div>
          </section>
        </div>
        <div class="col">
          ${isOwner ? `
          <section class="card"><h2>Add a member</h2>
            <form id="add-form" novalidate>
              <div class="field"><label for="mobile">Farmer's mobile number</label><input id="mobile" type="tel" inputmode="numeric" maxlength="11" placeholder="01XXXXXXXXX"></div>
              <label class="check"><input type="checkbox" id="add-create" checked> Can send reports for the group</label>
              <label class="check"><input type="checkbox" id="add-update"> Can edit the group's reports</label>
              <p class="err form-error" role="alert"></p>
              <button class="btn btn-primary self-start" type="submit">Add member</button>
            </form></section>
          <section class="card"><h2>Group settings</h2>
            <form id="rename-form" novalidate>
              <div class="field"><label for="group-name">Group name</label><input id="group-name" maxlength="80" value="${esc(group.name)}"></div>
              <p class="err form-error" role="alert"></p>
              <button class="btn btn-quiet btn-sm self-start" type="submit">Rename</button>
            </form>
            <button class="btn btn-danger btn-sm self-start" id="delete-group">Delete group</button>
          </section>` : `<section class="card"><p class="note">Only the group owner can add members, change permissions, rename or delete the group.</p></section>`}
          ${profile.role === "admin" && !isOwner ? `<section class="card"><h2>Moderation</h2><button class="btn btn-danger btn-sm self-start" id="delete-group">Delete group</button></section>` : ""}
        </div>
      </div>`
    wire(group)
  }

  function wire(group) {
    const on = (sel, ev, fn) => { const el = $(sel); if (el) el.addEventListener(ev, fn) }
    on("#add-form", "submit", e => { e.preventDefault(); busy(e.target, async () => {
      const mobile = $("#mobile").value.trim()
      if (!/^01[3-9]\d{8}$/.test(mobile)) throw new Error("Enter an 11-digit mobile number starting with 01.")
      await must(db.rpc("add_group_member", { p_group: id, p_mobile: mobile, p_can_create: $("#add-create").checked, p_can_update: $("#add-update").checked }))
      toast("Member added."); load()
    }) })
    $$("[data-perm]").forEach(box => box.addEventListener("change", async () => {
      const row = box.closest("tr")
      try {
        await must(db.rpc("set_member_permissions", { p_group: id, p_user: row.dataset.user,
          p_can_create: $("[data-perm=create]", row).checked, p_can_update: $("[data-perm=update]", row).checked }))
        toast("Permissions saved.")
      } catch (e) { toast(e.message); load() }
    }))
    $$("[data-remove]").forEach(b => b.addEventListener("click", async () => {
      if (!confirm("Remove this member from the group?")) return
      try { await must(db.rpc("remove_group_member", { p_group: id, p_user: b.closest("tr").dataset.user })); toast("Member removed."); load() }
      catch (e) { toast(e.message) }
    }))
    on("#leave", "click", async () => {
      if (!confirm("Leave this group?")) return
      try { await must(db.rpc("remove_group_member", { p_group: id, p_user: profile.id })); location.href = "groups.html" }
      catch (e) { toast(e.message) }
    })
    on("#rename-form", "submit", e => { e.preventDefault(); busy(e.target, async () => {
      const name = $("#group-name").value.trim()
      if (name.length < 3) throw new Error("Give the group a name of at least 3 letters.")
      await must(db.from("farmer_groups").update({ name }).eq("id", id))
      toast("Group renamed."); load()
    }) })
    on("#delete-group", "click", async () => {
      if (!confirm("Delete " + group.name + "? Its reports stay with the farmers who sent them.")) return
      try {
        const rows = await must(db.from("farmer_groups").delete().eq("id", id).select("id"))
        if (!rows.length) throw new Error("You cannot delete this group.")
        location.href = profile.role === "admin" ? "admin.html" : "groups.html"
      } catch (e) { toast(e.message) }
    })
  }

  await load()
})
