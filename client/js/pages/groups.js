// List of the farmer's groups, and a form to create one
startPage(["farmer"], async profile => {
  async function load() {
    $("#groups").innerHTML = loadingHtml()
    const rows = await must(db.from("group_members").select("group_id, can_create, can_update, farmer_groups(id, name, district, owner_id)").eq("user_id", profile.id))
    $("#groups").innerHTML = rows.length
      ? rows.filter(m => m.farmer_groups).map(m => {
          const g = m.farmer_groups
          const owner = g.owner_id === profile.id
          return `<a class="row" href="group.html?id=${g.id}"><span class="thumb">${icon("users")}</span>
            <span class="row-main"><strong>${esc(g.name)}</strong><small>${esc(g.district)}</small></span>
            ${owner ? '<span class="chip green">Owner</span>' : permChips(m)}</a>`
        }).join("")
      : emptyHtml("You are not in any group yet. Start one, or ask a group owner to add your mobile number.")
  }

  const form = $("#group-form")
  form.addEventListener("submit", event => {
    event.preventDefault()
    busy(form, async () => {
      const name = form.name.value.trim()
      if (name.length < 3) throw new Error("Give the group a name of at least 3 letters.")
      const id = await must(db.rpc("create_group", { p_name: name }))
      location.href = "group.html?id=" + id
    })
  })
  await load()
})

function permChips(m) {
  const chips = []
  if (m.can_create) chips.push('<span class="chip blue">Can send reports</span>')
  if (m.can_update) chips.push('<span class="chip blue">Can edit reports</span>')
  return chips.length ? `<span class="chips">${chips.join("")}</span>` : '<span class="chip">Can view</span>'
}
