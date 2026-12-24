'use client';
import React, { useState } from 'react';
import { Plus, Check, X } from 'lucide-react';
import { api } from '../../api/client';

export const ExpenseCategorySelect = ({
    categories = [],
    value,
    onChange,
    onCategoryCreated,
    required = true,
    disabled = false,
}) => {
    const [isAdding, setIsAdding] = useState(false);
    const [newName, setNewName] = useState('');
    const [newColor, setNewColor] = useState('#6366f1');
    const [saving, setSaving] = useState(false);
    const [errMsg, setErrMsg] = useState('');

    const handleCreate = async () => {
        if (!newName.trim() || newName.trim().length < 2) {
            setErrMsg('Enter at least 2 characters');
            return;
        }
        try {
            setSaving(true);
            setErrMsg('');
            const created = await api.post('/expenses/categories', {
                name: newName.trim(),
                color: newColor,
            });
            setNewName('');
            setIsAdding(false);
            if (onCategoryCreated) onCategoryCreated(created);
            if (onChange) onChange(created.id);
        } catch (err) {
            setErrMsg(err.message || 'Failed to add category');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center gap-2">
                <select
                    required={required}
                    disabled={disabled}
                    value={value || ''}
                    onChange={(e) => onChange && onChange(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 cursor-pointer disabled:opacity-60"
                >
                    <option value="">Select Category...</option>
                    {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                            {cat.name}
                        </option>
                    ))}
                </select>

                {!disabled && (
                    <button
                        type="button"
                        onClick={() => {
                            setIsAdding((prev) => !prev);
                            setErrMsg('');
                        }}
                        title="Create custom category"
                        className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-400 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Custom</span>
                    </button>
                )}
            </div>

            {isAdding && (
                <div className="p-2.5 rounded-xl bg-slate-950 border border-indigo-500/30 space-y-2">
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            placeholder="Custom category name (e.g. Drone Permit)"
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                        <input
                            type="color"
                            value={newColor}
                            onChange={(e) => setNewColor(e.target.value)}
                            className="w-8 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
                            title="Category badge color"
                        />
                        <button
                            type="button"
                            disabled={saving}
                            onClick={handleCreate}
                            className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                            title="Save category"
                        >
                            <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsAdding(false)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                            title="Cancel"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                    {errMsg && <p className="text-[11px] text-rose-400">{errMsg}</p>}
                </div>
            )}
        </div>
    );
};
