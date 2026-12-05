// Registration page
startPage("guest", () => {
  const form = $("#register-form")
  form.district.innerHTML = options(DISTRICTS, "Bogura")

  const showOfficerFields = () => ($("#officer-fields").hidden = form.role.value !== "officer")
  $$("input[name=role]", form).forEach(r => r.addEventListener("change", showOfficerFields))

  form.addEventListener("submit", event => {
    event.preventDefault()
    busy(form, async () => {
      const v = Object.fromEntries(new FormData(form))
      const name = v.name.trim()
      if (name.length < 2) throw new Error("Enter your full name.")
      if (!/^01[3-9]\d{8}$/.test(v.mobile.trim())) throw new Error("Enter an 11-digit mobile number starting with 01.")
      if (v.password.length < 8 || !/[A-Za-z]/.test(v.password) || !/\d/.test(v.password))
        throw new Error("The password needs at least 8 characters, with a letter and a number.")
      if (v.password !== v.confirm) throw new Error("The two passwords do not match.")
      if (v.role === "officer" && !v.employee_id.trim()) throw new Error("Officers must give their employee ID.")

      // The profile is created in the database by the on_auth_user_created trigger (setup.sql)
      const data = await must(db.auth.signUp({
        email: mobileToEmail(v.mobile),
        password: v.password,
        options: { data: {
          name, mobile: v.mobile.trim(), district: v.district, upazila: v.upazila.trim(), role: v.role,
          employee_id: v.role === "officer" ? v.employee_id.trim() : "", office: v.role === "officer" ? v.office.trim() : "",
        } },
      }))
      if (!data.session) {
        // Supabase is still set to confirm email addresses, which cannot work with mobile numbers
        throw new Error("Account created, but Supabase is asking for email confirmation. In Supabase, turn off \"Confirm email\" (see DEPLOY.md).")
      }
      if (v.role === "officer") {
        await db.auth.signOut()
        sessionStorage.setItem("ks-notice", "Your officer account has been created. You can sign in after an administrator approves it.")
        location.href = "login.html"
        return
      }
      await db.rpc("log_event", { p_event: "login" })
      location.href = "dashboard.html"
    })
  })
})
