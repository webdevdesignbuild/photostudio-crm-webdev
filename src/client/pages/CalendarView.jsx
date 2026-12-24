'use client';
import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { ChevronLeft, ChevronRight, Clock, MapPin, ExternalLink, } from 'lucide-react';
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, isValid } from 'date-fns';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import Link from 'next/link';
import { safeFormatDate, safeToISOString } from '../utils/date';
export const CalendarView = () => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedEvent, setSelectedEvent] = useState(null);

    const validCurrentDate = (currentDate instanceof Date && isValid(currentDate) && !isNaN(currentDate.getTime()))
        ? currentDate
        : new Date();

    const monthStart = startOfMonth(validCurrentDate);
    const monthEnd = endOfMonth(monthStart);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);

    let days = [];
    try {
        days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
    } catch {
        days = [];
    }

    const fetchCalendar = async () => {
        try {
            setLoading(true);
            const startStr = safeToISOString(calendarStart, new Date().toISOString());
            const endStr = safeToISOString(calendarEnd, new Date().toISOString());
            const res = await api.get(`/events/calendar?start=${startStr}&end=${endStr}`);
            setEvents(res || []);
        }
        catch (err) {
            console.error('Failed to load calendar events:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchCalendar();
    }, [currentDate]);
    const nextMonth = () => {
        try {
            setCurrentDate(addMonths(validCurrentDate, 1));
        } catch {
            setCurrentDate(new Date());
        }
    };
    const prevMonth = () => {
        try {
            setCurrentDate(subMonths(validCurrentDate, 1));
        } catch {
            setCurrentDate(new Date());
        }
    };
    const goToday = () => setCurrentDate(new Date());
    return (<div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Studio Calendar</h1>
          <p className="text-sm text-slate-400">
            Interactive schedule of all upcoming shoot events, crew assignments, and venue details.
          </p>
        </div>

        {/* Month Navigation */}
        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-1">
          <button onClick={prevMonth} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors">
            <ChevronLeft className="w-4 h-4"/>
          </button>
          <span className="px-4 text-xs font-bold text-white min-w-[130px] text-center">
            {safeFormatDate(validCurrentDate, 'MMMM yyyy', 'Calendar')}
          </span>
          <button onClick={nextMonth} className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors">
            <ChevronRight className="w-4 h-4"/>
          </button>
          <button onClick={goToday} className="px-3 py-1.5 text-xs font-semibold bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 rounded-lg transition-colors ml-1">
            Today
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
        {/* Day of Week Header */}
        <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-900/80 text-center py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
          <div>Sun</div>
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div>Sat</div>
        </div>

        {/* Day Cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-800/60 bg-slate-950/40">
          {days.map((day, idx) => {
            const dayEvents = events.filter((e) => {
              if (!e?.eventDate) return false;
              const d = new Date(e.eventDate);
              return !isNaN(d.getTime()) && isSameDay(d, day);
            });
            const isCurrentMonth = isSameMonth(day, monthStart);
            const isToday = isSameDay(day, new Date());
            return (<div key={idx} className={`min-h-[110px] p-2 flex flex-col justify-between transition-colors ${!isCurrentMonth ? 'opacity-30 bg-slate-900/20' : 'hover:bg-slate-100/70 dark:hover:bg-slate-900/30'} ${isToday ? 'bg-indigo-500/10' : ''}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full ${isToday
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-300'}`}>
                    {safeFormatDate(day, 'd', '')}
                  </span>
                  {dayEvents.length > 0 && (<span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/15 px-1.5 rounded-full">
                      {dayEvents.length} shoot{dayEvents.length > 1 ? 's' : ''}
                    </span>)}
                </div>

                {/* Event Pills */}
                <div className="space-y-1.5 mt-2 overflow-y-auto max-h-[85px]">
                  {dayEvents.map((evt) => (<button key={evt.id} onClick={() => setSelectedEvent(evt)} className="w-full text-left p-1.5 rounded-lg bg-indigo-500/15 border border-indigo-500/30 hover:bg-indigo-500/25 transition-all text-[11px] block truncate cursor-pointer">
                      <span className="font-semibold text-indigo-300 block truncate">
                        {evt.eventType}
                      </span>
                      <span className="text-[10px] text-slate-300 truncate block">
                        {evt.project?.name || 'Project Shoot'}
                      </span>
                    </button>))}
                </div>
              </div>);
        })}
        </div>
      </div>

      {/* Shoot Event Details Modal */}
      <Modal isOpen={!!selectedEvent} onClose={() => setSelectedEvent(null)} title={selectedEvent?.eventType || 'Shoot Details'} subtitle={selectedEvent?.project?.name}>
        {selectedEvent && (<div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-indigo-400 font-semibold flex items-center gap-1.5">
                <Clock className="w-4 h-4"/>
                {safeFormatDate(selectedEvent.eventDate, 'EEEE, dd MMMM yyyy')}
                {selectedEvent.startTime && ` (${selectedEvent.startTime} - ${selectedEvent.endTime})`}
              </span>
              <Badge variant="info" size="sm">
                {selectedEvent.status}
              </Badge>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
              <p className="font-semibold text-white">Client: {selectedEvent.project?.client?.name}</p>
              <p className="text-slate-400">Venue: {selectedEvent.venueName || 'Venue TBD'}</p>
              {selectedEvent.venueAddress && (<p className="text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-500"/>
                  {selectedEvent.venueAddress}
                </p>)}
            </div>

            {/* Crew assigned */}
            <div>
              <p className="font-semibold text-slate-300 mb-2 uppercase text-[10px] tracking-wider">
                Assigned Team ({selectedEvent.projectTeam?.length || 0})
              </p>
              <div className="space-y-1.5">
                {selectedEvent.projectTeam?.map((tm) => (<div key={tm.id} className="p-2 bg-slate-900 rounded-lg flex justify-between items-center">
                    <span className="font-medium text-white">{tm.staffProfile.name}</span>
                    <span className="text-indigo-400 capitalize">{tm.role.replace('_', ' ')}</span>
                  </div>))}
              </div>
            </div>

            {/* Link to project */}
            <div className="pt-3 border-t border-slate-800 flex justify-end">
              <Link href={`/projects/${selectedEvent.projectId}`} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-lg shadow-indigo-600/20">
                Open Full Project Page
                <ExternalLink className="w-3.5 h-3.5"/>
              </Link>
            </div>
          </div>)}
      </Modal>
    </div>);
};
