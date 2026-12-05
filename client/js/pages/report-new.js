// New report form (farmers only). Can be opened from a disease scan with the details filled in.
startPage(["farmer"], async profile => {
  const form = $("#report-form")
  form.crop.innerHTML = options(CROPS, param("crop") || "Rice (Aman)")
  form.problem_type.innerHTML = options(PROBLEM_TYPES, "Disease")
  form.upazila.value = profile.upazila || ""
  let photo = ""

  function showPhoto() {
    $("#attached").hidden = !photo
    $("#attached img").src = photo || ""
  }
  if (param("from") === "scan") {
    form.description.value = `KrishiSheba's scan says this may be ${param("disease") || "a disease"}. Please check and advise.`
    photo = safePhoto(sessionStorage.getItem("ks-scan-photo") || "")
    showPhoto()
  }
  $("#photo").addEventListener("change", async event => {
    const file = event.target.files[0]
    if (!file) return
    try {
      photo = await compressImage(file)
      showPhoto()
    } catch (e) { $(".form-error", form).textContent = e.message }
  })
  $("#remove-photo").addEventListener("click", () => { photo = ""; $("#photo").value = ""; showPhoto() })

  // Groups in which this farmer may send reports
  const memberships = await must(db.from("group_members").select("group_id, can_create, farmer_groups(name)").eq("user_id", profile.id).eq("can_create", true))
  if (memberships.length) {
    $("#group-field").hidden = false
    form.group_id.innerHTML = `<option value="">Just me</option>` + memberships.map(m =>
      `<option value="${m.group_id}"${String(m.group_id) === param("group") ? " selected" : ""}>${esc(m.farmer_groups ? m.farmer_groups.name : "Group " + m.group_id)}</option>`).join("")
  }

  form.addEventListener("submit", event => {
    event.preventDefault()
    busy(form, async () => {
      const description = form.description.value.trim()
      if (description.length < 10) throw new Error("Describe the problem in at least 10 characters.")
      const row = {
        crop: form.crop.value, problem_type: form.problem_type.value, description,
        affected_area: form.affected_area.value.trim() || null, upazila: form.upazila.value.trim() || null,
        photo: photo || null, group_id: form.group_id && form.group_id.value ? Number(form.group_id.value) : null,
      }
      const created = await must(db.from("reports").insert(row).select("id").single())
      sessionStorage.removeItem("ks-scan-photo")
      sessionStorage.setItem("ks-notice", "Your report KS-" + created.id + " was sent to the officers in " + profile.district + ".")
      location.href = "report.html?id=" + created.id
    })
  })
})
