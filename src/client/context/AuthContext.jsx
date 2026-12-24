'use client';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';
const AuthContext = createContext(undefined);
const AUTH_SNAPSHOT_KEY = 'photostudio_auth_snapshot';

function applyAuthPayload(res, { setUser, setStudios, setSubscription, setActiveStudio, setActiveRole }) {
    setUser(res.user);
    setStudios(res.studios || []);
    setSubscription(res.subscription || null);
    const savedStudioId = localStorage.getItem('photostudio_active_studio_id');
    const found = (res.studios || []).find((s) => s.studioId === savedStudioId);
    if (found) {
        setActiveStudio(found);
        setActiveRole(found.role);
    } else if (res.studios && res.studios.length > 0) {
        setActiveStudio(res.studios[0]);
        setActiveRole(res.studios[0].role);
        localStorage.setItem('photostudio_active_studio_id', res.studios[0].studioId);
    } else if (res.user?.systemRole === 'saas_admin') {
        setActiveStudio(null);
        setActiveRole('saas_admin');
        localStorage.removeItem('photostudio_active_studio_id');
    } else {
        setActiveStudio(null);
        setActiveRole(res.activeRole || 'none');
        localStorage.removeItem('photostudio_active_studio_id');
    }
}

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [studios, setStudios] = useState([]);
    const [activeStudio, setActiveStudio] = useState(null);
    const [activeRole, setActiveRole] = useState('none');
    const [subscription, setSubscription] = useState(null);
    const [loading, setLoading] = useState(true);
    const fetchCurrentUser = async ({ silent = false } = {}) => {
        try {
            const token = localStorage.getItem('photostudio_token');
            if (!token) {
                setLoading(false);
                return;
            }
            const res = await api.get('/auth/me', { forceRefresh: true });
            applyAuthPayload(res, { setUser, setStudios, setSubscription, setActiveStudio, setActiveRole });
            try {
                window.sessionStorage?.setItem(AUTH_SNAPSHOT_KEY, JSON.stringify(res));
            } catch {
                // ignore storage errors
            }
        }
        catch (err) {
            console.error('Session restore failed:', err);
            localStorage.removeItem('photostudio_token');
            localStorage.removeItem('photostudio_active_studio_id');
            try {
                window.sessionStorage?.removeItem(AUTH_SNAPSHOT_KEY);
            } catch {}
            setUser(null);
            setActiveStudio(null);
        }
        finally {
            if (!silent) {
                setLoading(false);
            }
        }
    };
    useEffect(() => {
        const token = localStorage.getItem('photostudio_token');
        if (!token) {
            setLoading(false);
            return;
        }
        let hydrated = false;
        try {
            const snapRaw = window.sessionStorage?.getItem(AUTH_SNAPSHOT_KEY);
            if (snapRaw) {
                const snap = JSON.parse(snapRaw);
                if (snap?.user) {
                    applyAuthPayload(snap, { setUser, setStudios, setSubscription, setActiveStudio, setActiveRole });
                    setLoading(false);
                    hydrated = true;
                }
            }
        } catch {
            // ignore snapshot parse errors
        }
        fetchCurrentUser({ silent: hydrated });
    }, []);
    const login = async (email, password) => {
        const res = await api.post('/auth/login', { email, password });
        localStorage.setItem('photostudio_token', res.accessToken);
        if (res.activeStudio) {
            localStorage.setItem('photostudio_active_studio_id', res.activeStudio.studioId);
        }
        else {
            localStorage.removeItem('photostudio_active_studio_id');
        }
        setUser(res.user);
        setStudios(res.studios || []);
        setActiveStudio(res.activeStudio || null);
        setActiveRole(res.user.systemRole === 'saas_admin' ? 'saas_admin' : res.activeStudio?.role || 'none');
        try {
            window.sessionStorage?.setItem(AUTH_SNAPSHOT_KEY, JSON.stringify({
                user: res.user,
                studios: res.studios || [],
                activeStudio: res.activeStudio || null,
                activeRole: res.user.systemRole === 'saas_admin' ? 'saas_admin' : res.activeStudio?.role || 'none',
                subscription: null,
            }));
        } catch {}
        return res;
    };
    const logout = () => {
        localStorage.removeItem('photostudio_token');
        localStorage.removeItem('photostudio_active_studio_id');
        try {
            window.sessionStorage?.removeItem(AUTH_SNAPSHOT_KEY);
        } catch {}
        api.clearCache();
        setUser(null);
        setStudios([]);
        setActiveStudio(null);
        setActiveRole('none');
        window.location.href = '/login';
    };
    const switchStudio = (studioId) => {
        const found = studios.find((s) => s.studioId === studioId);
        if (found) {
            setActiveStudio(found);
            setActiveRole(found.role);
            localStorage.setItem('photostudio_active_studio_id', found.studioId);
            api.clearCache();
            window.location.reload();
        }
    };
    return (<AuthContext.Provider value={{
            user,
            studios,
            activeStudio,
            activeRole,
            isFreelancer: activeStudio?.businessType === 'freelancer',
            subscription,
            isAuthenticated: !!user,
            loading,
            login,
            logout,
            switchStudio,
            refreshUser: fetchCurrentUser,
        }}>
      {children}
    </AuthContext.Provider>);
};
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
