// Admin actions that need the secret service role key, so they can only run on the server:
//   POST /api/admin/reset-password  { userId, password }  - farmers have no email, so an admin
//                                                           sets a new password for them
//   POST /api/admin/delete-user     { userId }            - removes the login and all their data
// Both check that the caller is an active admin, and refuse to act on admins or on yourself.
const { HttpError, readJson } = require("../lib/http")
const { supabase, requireAdmin, logActivity } = require("../lib/supabase")

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function target(admin, userId) {
  if (!UUID.test(String(userId || ""))) throw new HttpError(400, "Choose a user.")
  if (userId === admin.id) throw new HttpError(400, "You cannot do this to your own account.")
  const rows = await supabase(`/rest/v1/profiles?id=eq.${userId}&select=id,name,mobile,role`, { service: true })
  const user = rows && rows[0]
  if (!user) throw new HttpError(404, "User not found.")
  if (user.role === "admin") throw new HttpError(403, "You cannot do this to another administrator.")
  return user
}

async function resetPassword(req) {
  const admin = await requireAdmin(req)
  const { userId, password } = await readJson(req)
  const pw = String(password || "")
  if (pw.length < 8 || pw.length > 72 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw))
    throw new HttpError(400, "The new password needs 8 to 72 characters, with a letter and a number.")
  const user = await target(admin, userId)
  await supabase(`/auth/v1/admin/users/${user.id}`, { method: "PUT", service: true, body: { password: pw } })
  await logActivity(admin.id, "password_reset", user.mobile)
  return { ok: true, message: `New password set for ${user.name}. Tell them in person or by phone.` }
}

async function deleteUser(req) {
  const admin = await requireAdmin(req)
  const { userId } = await readJson(req)
  const user = await target(admin, userId)
  // Deleting the login also deletes the profile and everything that belongs to it (setup.sql)
  await supabase(`/auth/v1/admin/users/${user.id}`, { method: "DELETE", service: true })
  await logActivity(admin.id, "user_delete", `${user.name} (${user.mobile})`)
  return { ok: true, message: `${user.name}'s account was deleted.` }
}

module.exports = { resetPassword, deleteUser }
