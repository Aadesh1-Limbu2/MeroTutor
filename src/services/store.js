import { apiRequest } from './api';

export const SEED_TEACHERS = [];
export const SEED_REVIEWS = [];
export const SEED_BOOKINGS = [];

// Teachers
export async function fetchTeachers({ search = '', category = 'all', maxFee, mode, status = 'approved' } = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (category && category !== 'all') params.set('category', category);
  if (maxFee) params.set('maxFee', String(maxFee));
  if (mode && mode !== 'all') params.set('mode', mode);
  if (status === null) {
    params.set('status', 'all');
  } else if (status) {
    params.set('status', status);
  }

  const qs = params.toString();
  return apiRequest(`/api/teachers${qs ? `?${qs}` : ''}`);
}

export async function fetchTeacherById(id) {
  try {
    return await apiRequest(`/api/teachers/${encodeURIComponent(id)}`);
  } catch {
    return null;
  }
}

export async function submitTeacherApplication(teacherData) {
  return apiRequest('/api/teachers', {
    method: 'POST',
    body: teacherData
  });
}

export async function updateTeacherApproval(teacherId, status, isVerified = false) {
  return apiRequest(`/api/teachers/${encodeURIComponent(teacherId)}/approval`, {
    method: 'PATCH',
    body: { status, isVerified }
  });
}

// Bookings
export async function fetchBookings({ role, userId } = {}) {
  const params = new URLSearchParams();
  if (role) params.set('role', role);
  if (userId) params.set('userId', userId);
  const qs = params.toString();
  return apiRequest(`/api/bookings${qs ? `?${qs}` : ''}`);
}

export async function createBooking(bookingData) {
  return apiRequest('/api/bookings', {
    method: 'POST',
    body: bookingData
  });
}

export async function updateBookingStatus(bookingId, newStatus, notes = '') {
  return apiRequest(`/api/bookings/${encodeURIComponent(bookingId)}/status`, {
    method: 'PATCH',
    body: { status: newStatus, notes }
  });
}

// Reviews
export async function fetchReviews(teacherId) {
  const qs = teacherId ? `?teacherId=${encodeURIComponent(teacherId)}` : '';
  return apiRequest(`/api/reviews${qs}`);
}

export async function submitReview(reviewData) {
  return apiRequest('/api/reviews', {
    method: 'POST',
    body: reviewData
  });
}

// Favorites
export async function fetchFavorites(studentId) {
  if (!studentId) return [];
  return apiRequest(`/api/favorites?studentId=${encodeURIComponent(studentId)}`);
}

export async function toggleFavorite(teacherId, studentId) {
  if (!studentId) return [];
  return apiRequest('/api/favorites/toggle', {
    method: 'POST',
    body: { teacherId, studentId }
  });
}

// Notifications
export async function fetchNotifications() {
  try {
    return await apiRequest('/api/notifications');
  } catch {
    return [];
  }
}

export async function addNotification(notification) {
  return apiRequest('/api/notifications', {
    method: 'POST',
    body: notification
  });
}

export async function markNotificationAsRead(id) {
  return apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH'
  });
}

export async function markAllNotificationsRead() {
  return apiRequest('/api/notifications/read-all', {
    method: 'PATCH'
  });
}

// Admin platform statistics
export async function fetchAdminStats() {
  return apiRequest('/api/admin/stats');
}

// Contact form
export async function submitContactMessage(payload) {
  return apiRequest('/api/contact', {
    method: 'POST',
    body: payload
  });
}
