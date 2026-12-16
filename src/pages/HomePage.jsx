import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Hero from '../components/Hero';
import SearchSection from '../components/SearchSection';
import FeatureCards from '../components/FeatureCards';
import TeacherCard from '../components/TeacherCard';
import BecomeTeacherPromo from '../components/BecomeTeacherPromo';
import BookingModal from '../components/BookingModal';
import { fetchTeachers, fetchFavorites, toggleFavorite } from '../services/store';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { ArrowRight, Sparkles, GraduationCap } from 'lucide-react';

export default function HomePage({ onOpenAuth }) {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [featuredTeachers, setFeaturedTeachers] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [selectedTeacherForBooking, setSelectedTeacherForBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showGuestBanner, setShowGuestBanner] = useState(true);

  useEffect(() => {
    loadFeatured();
  }, []);

  async function loadFeatured() {
    setLoading(true);
    try {
      const teachers = await fetchTeachers({ status: 'approved' });
      // Get the 4 main featured categories: Math, Science, Football, Coding
      const math = teachers.find(t => t.category === 'math') || teachers[0];
      const science = teachers.find(t => t.category === 'science') || teachers[1];
      const football = teachers.find(t => t.category === 'football') || teachers[2];
      const coding = teachers.find(t => t.category === 'coding') || teachers[3];

      const topFour = [math, science, football, coding].filter(Boolean);
      setFeaturedTeachers(topFour);

      const favs = await fetchFavorites(user?.id);
      setFavorites(favs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleFavorite(teacherId) {
    if (!user) {
      onOpenAuth({
        mode: 'login',
        title: 'Sign In to Save Favorites',
        subtitle: 'Please sign in with your email address or continue with Google (Gmail) to save teachers to your favorites.'
      });
      return;
    }
    const updated = await toggleFavorite(teacherId, user?.id);
    setFavorites(updated);
    showToast(
      updated.includes(teacherId)
        ? 'Added teacher to favorites ❤️'
        : 'Removed teacher from favorites'
    );
  }

  function handleBook(teacher) {
    if (!user) {
      onOpenAuth({
        mode: 'login',
        title: 'Sign In to Book a Lesson',
        subtitle: `Please sign in with your email address or continue with Google (Gmail) to book a lesson with ${teacher.name}.`,
        onSuccess: () => setSelectedTeacherForBooking(teacher)
      });
      return;
    }
    setSelectedTeacherForBooking(teacher);
  }

  return (
    <div>
      {/* Guest Welcome & Sign In Callout (Shown when new visitor is not signed in) */}
      {!user && showGuestBanner && (
        <div className="bg-gradient-to-r from-blue-50 via-sky-50 to-indigo-50 border-b border-blue-200/80 px-4 py-3 sm:py-3.5 transition-all">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-blue-100 text-brand-600 flex items-center justify-center flex-shrink-0 shadow-xs">
                <Sparkles className="w-4 h-4 text-brand-600" />
              </div>
              <p className="text-xs sm:text-sm text-slate-700 font-medium">
                <strong className="text-slate-900 font-bold">New to MeroTutor?</strong> Please sign in with your email address or continue with Google to book teachers or apply to teach.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => onOpenAuth({
                  mode: 'login',
                  title: 'Sign In to MeroTutor',
                  subtitle: 'Sign in with your email address or continue with Google (Gmail).'
                })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-brand-300 text-slate-800 font-bold text-xs shadow-sm hover:bg-slate-50 transition-all"
              >
                <span>Sign In with Email</span>
              </button>
              <button
                onClick={() => onOpenAuth({
                  mode: 'login',
                  title: 'Sign In with Google (Gmail)',
                  subtitle: 'Quick one-click access using your Google account.'
                })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm transition-all"
              >
                <span>Continue with Google</span>
              </button>
              <button
                onClick={() => setShowGuestBanner(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg ml-1 text-xs font-bold"
                aria-label="Dismiss banner"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Hero Section */}
      <Hero onOpenAuth={onOpenAuth} />

      {/* 2. Prominent Search Section */}
      <SearchSection />

      {/* 3. Platform Features (4 Pastel Cards) */}
      <FeatureCards />

      {/* 4. Featured Teachers Section + Become a Teacher Banner */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Heading & View All Button */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-blue-50 text-brand-700 border border-blue-200 mb-2">
              Verified Mentors
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Featured Teachers
            </h2>
            <p className="text-slate-600 text-sm sm:text-base mt-1">
              Meet some of our top-rated tutors and coaches.
            </p>
          </div>

          <Link
            to="/teachers"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white hover:bg-slate-50 border-2 border-slate-200 hover:border-brand-300 text-slate-800 hover:text-brand-700 text-sm font-bold shadow-sm transition-all self-start sm:self-auto"
          >
            <span>View All Teachers</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Layout: 4 Teacher Cards + Become a Teacher Promotional Sidebar Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Grid: 4 Featured Teacher Cards OR Clean Empty State */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {loading ? (
              <div className="col-span-2 py-16 text-center text-slate-400">
                Loading verified teachers...
              </div>
            ) : featuredTeachers.length === 0 ? (
              <div className="col-span-2 p-8 sm:p-12 bg-white rounded-3xl border border-slate-200/90 text-center shadow-xs">
                <div className="w-16 h-16 rounded-2xl bg-blue-50 text-brand-600 border border-blue-200 flex items-center justify-center mx-auto mb-4 shadow-xs">
                  <GraduationCap className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">No Teachers Listed Yet</h3>
                <p className="text-slate-600 text-sm max-w-md mx-auto mb-6 leading-relaxed">
                  Be the first educator to share your skills with students across Nepal. Set your own hourly rate and build your brand.
                </p>
                <Link
                  to="/become-a-teacher"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm transition-all"
                >
                  <span>Apply to Teach</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              featuredTeachers.map(teacher => (
                <TeacherCard
                  key={teacher.id}
                  teacher={teacher}
                  isFavorite={favorites.includes(teacher.id)}
                  onToggleFavorite={handleToggleFavorite}
                  onBook={handleBook}
                />
              ))
            )}
          </div>

          {/* Right Sidebar: Become a Teacher Banner */}
          <div className="lg:col-span-4 sticky top-24">
            <BecomeTeacherPromo onOpenAuth={onOpenAuth} />
          </div>

        </div>

      </section>

      {/* Booking Modal */}
      {selectedTeacherForBooking && (
        <BookingModal
          isOpen={Boolean(selectedTeacherForBooking)}
          onClose={() => setSelectedTeacherForBooking(null)}
          teacher={selectedTeacherForBooking}
          onSuccess={() => {
            showToast('Booking submitted successfully! You can track it in your Dashboard.');
          }}
        />
      )}
    </div>
  );
}
