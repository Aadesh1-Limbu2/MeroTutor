import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Search, UserPlus, Sparkles, Star, BookOpen, ShieldCheck, GraduationCap } from 'lucide-react';

export default function Hero({ onOpenAuth }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  function handleBecomeTeacherClick(e) {
    if (!user) {
      e.preventDefault();
      if (onOpenAuth) {
        onOpenAuth({
          mode: 'register',
          defaultRole: 'teacher',
          title: 'Sign In to Become a Teacher',
          subtitle: 'Please sign in with your email address or continue with Google (Gmail) to submit your teacher credentials and start teaching.',
          onSuccess: () => navigate('/become-a-teacher')
        });
      }
    }
  }
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/70 via-sky-50/40 to-slate-50 pt-12 pb-16 lg:pt-16 lg:pb-24">
      {/* Decorative background blurs */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-200/40 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="absolute bottom-10 left-10 w-72 h-72 bg-amber-100/50 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Column: Headline, Subtitle, CTA Buttons */}
          <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left">
            
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-blue-200/80 text-brand-700 text-xs font-bold shadow-sm mb-6">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Nepal's Premier 1-on-1 Tutoring & Coaching Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.12] mb-6">
              Find the Perfect Teacher or{' '}
              <span className="bg-gradient-to-r from-brand-600 to-sky-500 bg-clip-text text-transparent">
                Share Your Skills!
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-slate-600 leading-relaxed max-w-2xl mb-8">
              Learn from the best tutors and coaches, or become a teacher and inspire others. Together, let's build a smarter community!
            </p>

            {/* Two Action Buttons */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 mb-10 w-full sm:w-auto">
              <Link
                to="/teachers"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-700 hover:to-brand-800 text-white font-bold text-base shadow-md hover:shadow-hover hover:-translate-y-0.5 transition-all"
              >
                <Search className="w-5 h-5" />
                <span>Find a Teacher</span>
              </Link>

              <Link
                to="/become-a-teacher"
                onClick={handleBecomeTeacherClick}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-white hover:bg-slate-50 border-2 border-slate-200 hover:border-brand-300 text-slate-800 hover:text-brand-700 font-bold text-base shadow-sm hover:shadow transition-all"
              >
                <UserPlus className="w-5 h-5 text-brand-600" />
                <span>Become a Teacher</span>
              </Link>
            </div>

            {/* Trust Badges Bar */}
            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200/80 w-full max-w-lg">
              <div>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">1,800+</div>
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-0.5">
                  Verified Tutors
                </div>
              </div>
              <div className="border-l border-slate-200 pl-6">
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">4.9 ★</div>
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-0.5">
                  Average Rating
                </div>
              </div>
              <div className="border-l border-slate-200 pl-6">
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">30k+</div>
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-0.5">
                  Lessons Taught
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: Educational Graphics & Platform Showcase (No human photos) */}
          <div className="lg:col-span-5 relative flex justify-center">
            <div className="relative w-full max-w-md">
              
              {/* Soft decorative background circles */}
              <div className="absolute -top-6 -right-6 w-72 h-72 rounded-full bg-blue-100/70 -z-10" />
              <div className="absolute -bottom-6 -left-6 w-56 h-56 rounded-full bg-amber-100/60 -z-10" />

              {/* Main Educational Graphics Card */}
              <div className="relative rounded-3xl p-7 shadow-float border-2 border-slate-200/90 bg-gradient-to-br from-white via-blue-50/40 to-indigo-50/30 overflow-hidden">
                
                {/* Header Icon & Brand Pill */}
                <div className="flex items-center justify-between mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
                    <GraduationCap className="w-8 h-8" />
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live Learning Platform
                  </span>
                </div>

                <h3 className="text-xl font-extrabold text-slate-900 tracking-tight mb-2">
                  Nepal's Premier Learning Network
                </h3>
                <p className="text-slate-600 text-xs sm:text-sm leading-relaxed mb-6">
                  Personalized 1-on-1 academic tutoring, IT & coding mentorship, and athletic coaching.
                </p>

                {/* Popular Subjects Showcase Cards */}
                <div className="space-y-2.5 mb-6">
                  <div className="p-3 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 text-brand-600 flex items-center justify-center font-bold text-sm">
                        📐
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">Mathematics & SEE Calculus</div>
                        <div className="text-[11px] text-slate-500">Algebra, Geometry, +2 Math</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-brand-600">Online & Home</span>
                  </div>

                  <div className="p-3 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-sm">
                        💻
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">Coding & Web Development</div>
                        <div className="text-[11px] text-slate-500">Python, React, Algorithms</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-purple-600">Live 1-on-1</span>
                  </div>

                  <div className="p-3 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-sm">
                        🔬
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900">Science & Entrance Prep</div>
                        <div className="text-[11px] text-slate-500">Physics, IOE / CEE Preparation</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-amber-600">Verified</span>
                  </div>
                </div>

                {/* Bottom Trust Line */}
                <div className="pt-4 border-t border-slate-200/80 flex items-center justify-between text-xs font-semibold text-slate-600">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Verified Teachers</span>
                  </div>
                  <div className="flex items-center gap-1 text-amber-500">
                    <Star className="w-4 h-4 fill-amber-400" />
                    <span className="font-bold text-slate-800">4.9/5 Rating</span>
                  </div>
                </div>

              </div>

              {/* Floating Top Badge */}
              <div className="absolute -top-4 -left-4 bg-white rounded-2xl p-3 shadow-float border border-slate-100 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center font-bold text-base shadow-sm">
                  <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">Verified Educators</div>
                  <div className="text-[10px] text-slate-500">Background Checked</div>
                </div>
              </div>

              {/* Floating Bottom Badge */}
              <div className="absolute -bottom-4 -right-4 bg-white rounded-2xl p-3 shadow-float border border-slate-100 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-brand-600 flex items-center justify-center font-bold text-base shadow-sm">
                  <BookOpen className="w-5 h-5 text-brand-600" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">Interactive Lessons</div>
                  <div className="text-[10px] text-slate-500">Flexible Scheduling</div>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
