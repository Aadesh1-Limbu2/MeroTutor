const { DAYS, MODES, EMAIL_RE, clean, uniqBy, intOrNull } = require("./utils");

// Courses and available days live in their own tables (teacher_courses / teacher_availability).
// attachLists() adds them to rows as arrays: row.courses, row.availability.
async function attachLists(db, rows) {
  if (!rows.length) return rows;
  const ids = rows.map((r) => r.id);
  const marks = ids.map(() => "?").join(",");
  const [courses] = await db.execute(`SELECT teacher_id, name FROM teacher_courses WHERE teacher_id IN (${marks}) ORDER BY id`, ids);
  const [days] = await db.execute(`SELECT teacher_id, day FROM teacher_availability WHERE teacher_id IN (${marks})`, ids);
  const cMap = new Map(), dMap = new Map();
  courses.forEach((c) => cMap.set(c.teacher_id, [...(cMap.get(c.teacher_id) || []), c.name]));
  days.forEach((d) => dMap.set(d.teacher_id, [...(dMap.get(d.teacher_id) || []), d.day]));
  return rows.map((r) => ({
    ...r,
    courses: cMap.get(r.id) || [],
    availability: (dMap.get(r.id) || []).sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b)),
  }));
}

async function saveLists(conn, teacherId, courses, availability) {
  await conn.execute("DELETE FROM teacher_courses WHERE teacher_id = ?", [teacherId]);
  await conn.execute("DELETE FROM teacher_availability WHERE teacher_id = ?", [teacherId]);
  if (courses.length) {
    await conn.query("INSERT INTO teacher_courses (teacher_id, name) VALUES ?", [courses.map((name) => [teacherId, name])]);
  }
  if (availability.length) {
    await conn.query("INSERT INTO teacher_availability (teacher_id, day) VALUES ?", [availability.map((day) => [teacherId, day])]);
  }
}

// Validates a teacher application / profile edit body.
function parseTeacher(b) {
  const courses = Array.isArray(b.courses)
    ? uniqBy(b.courses.map((c) => clean(c, 60)).filter(Boolean), (c) => c.toLowerCase()).slice(0, 20) : [];
  const data = {
    fullName: clean(b.fullName, 100), email: clean(b.email, 150).toLowerCase(), phone: clean(b.phone, 20),
    courses, mode: clean(b.mode, 10), city: clean(b.city, 100), qualification: clean(b.qualification, 150),
    institution: clean(b.institution, 150), fieldOfStudy: clean(b.fieldOfStudy, 150), graduationYear: intOrNull(b.graduationYear),
    experience: intOrNull(b.experience), rate: intOrNull(b.rate),
    availability: Array.isArray(b.availability) ? uniqBy(b.availability.filter((d) => DAYS.includes(d))) : [],
    languages: clean(b.languages, 150), bio: clean(b.bio, 2000), methodology: clean(b.methodology, 2000),
  };
  if (!data.fullName || !data.email || !courses.length || !MODES.includes(data.mode))
    return { error: "Fill in name, email, courses and teaching mode." };
  if (!EMAIL_RE.test(data.email)) return { error: "Enter a valid email address." };
  if ((data.mode === "offline" || data.mode === "both") && !data.city) return { error: "Add your city for offline classes." };
  if (Number.isNaN(data.experience) || Number.isNaN(data.rate) || Number.isNaN(data.graduationYear))
    return { error: "Experience, rate, and graduation year must be numbers." };
  if ((data.experience !== null && (data.experience < 0 || data.experience > 80)) || (data.rate !== null && (data.rate < 0 || data.rate > 1000000)))
    return { error: "Experience or rate is out of range." };
  if (data.graduationYear !== null && (data.graduationYear < 1950 || data.graduationYear > 2100))
    return { error: "Graduation year must be between 1950 and 2100." };
  return { data };
}

// Fields that describe who the teacher is and what they claim to offer.
// Changing any of them on an approved profile sends it back to admin review.
const norm = (list) => [...list].map((s) => s.toLowerCase()).sort().join("|");
function changedSensitiveFields(current, next) {
  const changed = [];
  if (current.full_name !== next.fullName) changed.push("name");
  if ((current.qualification || "") !== next.qualification) changed.push("qualification");
  if ((current.institution || "") !== next.institution) changed.push("institution");
  if ((current.field_of_study || "") !== next.fieldOfStudy) changed.push("fieldOfStudy");
  if ((current.graduation_year ?? null) !== next.graduationYear) changed.push("graduationYear");
  if ((current.experience ?? null) !== next.experience) changed.push("experience");
  if ((current.bio || "") !== next.bio) changed.push("bio");
  if (norm(current.courses) !== norm(next.courses)) changed.push("courses");
  return changed;
}

module.exports = { attachLists, saveLists, parseTeacher, changedSensitiveFields };
