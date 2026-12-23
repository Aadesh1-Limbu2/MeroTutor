const userAvatarUrl = (r) => (r.avatar_path ? `/api/me/avatar?v=${encodeURIComponent(r.avatar_path)}` : null);

const userOut = (r) => ({
  id: r.id, name: r.name, email: r.email, role: r.role || "student", phone: r.phone || "", city: r.city || "", bio: r.bio || "",
  emailUpdates: !!r.email_updates, classReminders: !!r.class_reminders,
  avatarUrl: userAvatarUrl(r),
});

const avatarUrlFor = (r) => (r.avatar_path ? `/api/teachers/${r.id}/avatar?v=${encodeURIComponent(r.avatar_path)}` : null);

// full application (owner / admin only). Expects r.courses and r.availability to be arrays.
const teacherOut = (r) => ({
  id: r.id, status: r.status, fullName: r.full_name, email: r.email, phone: r.phone || "",
  courses: r.courses, mode: r.mode, city: r.city || "", qualification: r.qualification || "",
  institution: r.institution || "", fieldOfStudy: r.field_of_study || "", graduationYear: r.graduation_year ?? "",
  experience: r.experience ?? "", rate: r.rate ?? "", availability: r.availability,
  languages: r.languages || "", bio: r.bio || "", methodology: r.methodology || "",
  avatarUrl: avatarUrlFor(r),
  hasCertificate: !!r.certificate_path,
  certificateName: r.certificate_name || "",
  verificationStatus: r.verification_status || "unsubmitted",
  verificationReason: r.verification_reason || "",
  verifiedAt: r.verified_at || null,
  rejectionReason: r.rejection_reason || "", createdAt: r.created_at,
});

// public view: no email, phone, user id, or private certificate paths
const publicTeacher = (r) => ({
  id: r.id, fullName: r.full_name, courses: r.courses, mode: r.mode, city: r.city || "",
  qualification: r.qualification || "",
  institution: r.institution || "", fieldOfStudy: r.field_of_study || "", graduationYear: r.graduation_year ?? null,
  experience: r.experience ?? null, rate: r.rate ?? null,
  availability: r.availability, languages: r.languages || "", bio: r.bio || "", methodology: r.methodology || "",
  avatarUrl: avatarUrlFor(r),
  verified: r.verification_status === "verified",
});

const asList = (v) => {
  if (Array.isArray(v)) return v;
  try { const p = JSON.parse(v || "[]"); return Array.isArray(p) ? p : []; } catch { return []; }
};

module.exports = { userOut, teacherOut, publicTeacher, asList };
