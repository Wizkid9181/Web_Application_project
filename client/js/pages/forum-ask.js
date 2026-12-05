// Post a new forum question
startPage("user", () => {
  const form = $("#ask-form")
  form.crop.innerHTML = options(FORUM_CROPS, "Rice")
  form.addEventListener("submit", event => {
    event.preventDefault()
    busy(form, async () => {
      const title = form.title.value.trim(), body = form.body.value.trim()
      if (title.length < 8) throw new Error("Write a question of at least 8 characters.")
      if (body.length < 10) throw new Error("Add some details (at least 10 characters).")
      const post = await must(db.from("forum_posts").insert({ crop: form.crop.value, title, body }).select("id").single())
      location.href = "forum-post.html?id=" + post.id
    })
  })
})
