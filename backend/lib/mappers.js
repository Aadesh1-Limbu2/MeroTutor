const userOut = (r) => ({
  id: r.id, name: r.name, email: r.email, role: r.role || "student", phone: r.phone || "", city: r.city || "", bio: r.bio || "",
  emailUpdates: !!r.email_updates, classReminders: !!r.class_reminders,
});

// full application (owner / admin only). Expects r.courses and r.availability to be arrays.
const teacherOut = (r) => ({
  id: r.id, status: r.status, fullName: r.full_name, email: r.email, phone: r.phone || "",
  courses: r.courses, mode: r.mode, city: r.city || "", qualification: r.qualification || "",
  experience: r.experience ?? "", rate: r.rate ?? "", availability: r.availability,
  languages: r.languages || "", bio: r.bio || "", rejectionReason: r.rejection_reason || "", createdAt: r.created_at,
});

// public view: no email, phone or user id
const publicTeacher = (r) => ({
  id: r.id, fullName: r.full_name, courses: r.courses, mode: r.mode, city: r.city || "",
  qualification: r.qualification || "", experience: r.experience ?? null, rate: r.rate ?? null,
  availability: r.availability, languages: r.languages || "", bio: r.bio || "",
});

const asList = (v) => {
  if (Array.isArray(v)) return v;
  try { const p = JSON.parse(v || "[]"); return Array.isArray(p) ? p : []; } catch { return []; }
};

module.exports = { userOut, teacherOut, publicTeacher, asList };
