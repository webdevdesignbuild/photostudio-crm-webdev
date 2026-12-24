'use client';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Camera, Lock, Mail, Sparkles, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { validateEmail } from '../utils/validation';
export const Login = () => {
    const { login } = useAuth();
    const router = useRouter();
    const [email, setEmail] = useState('owner@auralumina.com');
    const [password, setPassword] = useState('Password@123');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    // Studio registration mode
    const [isRegistering, setIsRegistering] = useState(false);

    // Pre-warm backend and remote database connection immediately on login page mount
    React.useEffect(() => {
        api.get('/auth/ping').catch(() => {});
    }, []);

    const [regForm, setRegForm] = useState({
        studioName: '',
        studioSlug: '',
        studioEmail: '',
        ownerName: '',
        ownerEmail: '',
        password: 'Password@123',
    });
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        const emailErr = validateEmail(email, { required: true, fieldName: 'Email address' });
        if (emailErr) {
            setError(emailErr);
            return;
        }

        setLoading(true);
        try {
            let res;
            try {
                res = await login(email, password);
            } catch (err) {
                // If cold-start or proxy glitch occurs, silently retry once after 600ms
                if (err.message?.includes('500') || err.message?.includes('network') || err.message?.includes('Failed to fetch')) {
                    await new Promise((resolve) => setTimeout(resolve, 600));
                    res = await login(email, password);
                } else {
                    throw err;
                }
            }
            if (res?.user?.systemRole === 'saas_admin') {
                router.push('/saas-admin');
            } else {
                router.push('/');
            }
        }
        catch (err) {
            setError(err.message || 'Login failed. Please check your credentials.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleRegister = async (e) => {
        e.preventDefault();
        setError(null);

        const studioEmailErr = validateEmail(regForm.studioEmail, { required: true, fieldName: 'Studio email' });
        if (studioEmailErr) {
            setError(studioEmailErr);
            return;
        }

        const ownerEmailErr = validateEmail(regForm.ownerEmail, { required: true, fieldName: 'Owner email' });
        if (ownerEmailErr) {
            setError(ownerEmailErr);
            return;
        }

        setLoading(true);
        try {
            await api.post('/auth/register-studio', regForm);
            await login(regForm.ownerEmail, regForm.password);
            router.push('/');
        }
        catch (err) {
            setError(err.message || 'Registration failed.');
        }
        finally {
            setLoading(false);
        }
    };
    const setDemoCredentials = (demoEmail) => {
        setEmail(demoEmail);
        setPassword('Password@123');
    };
    return (<div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Top right theme toggle */}
      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle showLabel/>
      </div>

      {/* Background ambient decorative glows */}
      <div className="absolute top-1/4 -left-32 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none"/>
      <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-violet-600/15 rounded-full blur-3xl pointer-events-none"/>

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Brand header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-500 flex items-center justify-center text-white shadow-xl shadow-indigo-600/25">
            <Camera className="w-8 h-8 text-white"/>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">PhotoStudio OS</h1>
          <p className="text-sm text-slate-400">
            All-in-one Operating System for Photography Studios & Agencies
          </p>
        </div>

        {/* Card */}
        <div className="glass-panel p-8 rounded-2xl shadow-2xl border border-slate-800">
          {error && (<div className="mb-6 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-medium">
              {error}
            </div>)}

          {!isRegistering ? (<form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5"/>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@studio.com" className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"/>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5"/>
                  <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"/>
                </div>
              </div>

              <button type="submit" disabled={loading} className="w-full mt-2 py-3 px-4 rounded-xl font-semibold text-sm bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white force-text-white shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
                {loading ? 'Signing in...' : 'Sign In to Studio'}
                <ArrowRight className="w-4 h-4 text-white stroke-white"/>
              </button>

              <div className="pt-2 text-center">
                <button type="button" onClick={() => setIsRegistering(true)} className="text-xs text-indigo-400 hover:underline">
                  Onboard a new photography studio? Register here
                </button>
              </div>
            </form>) : (<form onSubmit={handleRegister} className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Create New Studio Tenant</h3>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Studio Business Name</label>
                <input required placeholder="e.g. Lumos Wedding Studio" value={regForm.studioName} onChange={(e) => setRegForm({
                ...regForm,
                studioName: e.target.value,
                studioSlug: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '-'),
            })} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"/>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Studio URL Slug</label>
                  <input required value={regForm.studioSlug} onChange={(e) => setRegForm({ ...regForm, studioSlug: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"/>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Studio Email</label>
                  <input type="email" required value={regForm.studioEmail} onChange={(e) => setRegForm({ ...regForm, studioEmail: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"/>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Owner Name</label>
                  <input required value={regForm.ownerName} onChange={(e) => setRegForm({ ...regForm, ownerName: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"/>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Owner Email</label>
                  <input type="email" required value={regForm.ownerEmail} onChange={(e) => setRegForm({ ...regForm, ownerEmail: e.target.value })} className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"/>
                </div>
              </div>

              <button type="submit" disabled={loading} className="w-full py-2.5 mt-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 transition-colors">
                {loading ? 'Creating Studio...' : 'Register & Enter Studio'}
              </button>

              <button type="button" onClick={() => setIsRegistering(false)} className="w-full text-center text-xs text-slate-400 hover:text-white pt-1">
                Back to Sign In
              </button>
            </form>)}

          {/* Quick Demo Role Switcher */}
          <div className="mt-8 pt-6 border-t border-slate-800/80">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400"/>
              Quick Demo Logins (Password: Password@123)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setDemoCredentials('owner@auralumina.com')} className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-left text-xs transition-colors">
                <span className="font-semibold text-indigo-400 block">Studio Owner</span>
                <span className="text-[10px] text-slate-400 truncate block">owner@auralumina.com</span>
              </button>
              <button type="button" onClick={() => setDemoCredentials('manager@auralumina.com')} className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-left text-xs transition-colors">
                <span className="font-semibold text-sky-400 block">Studio Manager</span>
                <span className="text-[10px] text-slate-400 truncate block">manager@auralumina.com</span>
              </button>
              <button type="button" onClick={() => setDemoCredentials('photo@auralumina.com')} className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-left text-xs transition-colors">
                <span className="font-semibold text-emerald-400 block">Photographer</span>
                <span className="text-[10px] text-slate-400 truncate block">photo@auralumina.com</span>
              </button>
              <button type="button" onClick={() => setDemoCredentials('admin@photostudiocrm.com')} className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 text-left text-xs transition-colors">
                <span className="font-semibold text-purple-400 block">SaaS Platform Admin</span>
                <span className="text-[10px] text-slate-400 truncate block">admin@photostudiocrm.com</span>
              </button>
            </div>
          </div>

          {/* Pricing & Public Registration Links */}
          <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <Link href="/pricing" className="hover:text-indigo-400 flex items-center gap-1 font-semibold transition-colors">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>Explore Plans & Pricing</span>
            </Link>
            <Link href="/register" className="text-purple-400 hover:text-purple-300 font-semibold underline transition-colors">
              Register New Studio
            </Link>
          </div>
        </div>
      </div>
    </div>);
};
