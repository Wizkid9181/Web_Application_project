// Sign in page
startPage("guest", () => {
  const notice = sessionStorage.getItem("ks-notice")
  if (notice) {
    $("#notice").textContent = notice
    $("#notice").hidden = false
    sessionStorage.removeItem("ks-notice")
  }

  $("#login-form").addEventListener("submit", event => {
    event.preventDefault()
    const form = event.target
    busy(form, async () => {
      const mobile = form.mobile.value.trim()
      const password = form.password.value
      if (!/^01[3-9]\d{8}$/.test(mobile)) throw new Error("Enter an 11-digit mobile number starting with 01.")
      if (!password) throw new Error("Enter your password.")
      await must(db.auth.signInWithPassword({ email: mobileToEmail(mobile), password }))

      const profile = await loadProfile()
      if (!profile) {
        await db.auth.signOut()
        throw new Error("This account has no profile. Run supabase/setup.sql before registering accounts.")
      }
      if (profile.banned) {
        await db.auth.signOut()
        throw new Error("Your account has been blocked" + (profile.ban_reason ? ": " + profile.ban_reason : "."))
      }
      if (!profile.approved) {
        await db.auth.signOut()
        throw new Error("Your officer account is waiting for an administrator's approval.")
      }
      await db.rpc("log_event", { p_event: "login" })
      const next = param("next")
      // Only go to a page on this website after signing in
      location.href = next && /^[a-z-]+\.html(\?[\w=&%-]*)?$/.test(next) ? next : HOME[profile.role]
    })
  })
})
