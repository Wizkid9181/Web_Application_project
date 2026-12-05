// Profile, password and devices
startPage("user", profile => {
  const form = $("#profile-form")
  $("#who").textContent = ROLE_NAME[profile.role] + " · registered " + fmtDate(profile.created_at)
  form.name.value = profile.name
  $("#mobile").value = profile.mobile
  form.district.innerHTML = options(DISTRICTS.includes(profile.district) ? DISTRICTS : [profile.district, ...DISTRICTS], profile.district)
  form.upazila.value = profile.upazila || ""
  if (profile.role === "officer") {
    $("#office-field").hidden = false
    form.office.value = profile.office || ""
    form.district.disabled = true // an officer's district decides which reports they see; an admin changes it
  }

  form.addEventListener("submit", event => {
    event.preventDefault()
    busy(form, async () => {
      const name = form.name.value.trim()
      if (name.length < 2) throw new Error("Enter your full name.")
      const changes = { name, upazila: form.upazila.value.trim() || null }
      if (profile.role !== "officer") changes.district = form.district.value
      else changes.office = form.office.value.trim() || null
      await must(db.from("profiles").update(changes).eq("id", profile.id))
      toast("Profile saved.")
      renderHeader({ ...profile, ...changes })
    })
  })

  const pw = $("#password-form")
  pw.addEventListener("submit", event => {
    event.preventDefault()
    busy(pw, async () => {
      const current = $("#current").value, next = $("#new-password").value
      if (!current) throw new Error("Enter your current password.")
      if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) throw new Error("The new password needs at least 8 characters, with a letter and a number.")
      if (next === current) throw new Error("The new password must be different.")
      // Check the current password first, so someone using an unlocked phone cannot change it
      const check = await signInWithMobile(profile.mobile, current)
      if (check.error) {
        if (/invalid login credentials/i.test(check.error.message)) throw new Error("Your current password is wrong.")
        throw new Error(friendlyError(check.error))
      }
      await must(db.auth.updateUser({ password: next }))
      await db.auth.signOut({ scope: "others" })
      await db.rpc("log_event", { p_event: "password_change" })
      $("#current").value = ""
      $("#new-password").value = ""
      toast("Password changed. Other devices have been signed out.")
    })
  })

  $("#sign-out-others").addEventListener("click", async () => {
    const { error } = await db.auth.signOut({ scope: "others" })
    toast(error ? friendlyError(error) : "All other devices are signed out.")
  })
})
