'use client';
import React, { useState, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { isValidPhone, validatePhone } from '../../utils/validation';

export { isValidPhone, validatePhone };

export const COUNTRY_CODES = [
    { code: '+91', country: 'India', flag: '🇮🇳', iso: 'IN' },
    { code: '+1', country: 'United States / Canada', flag: '🇺🇸', iso: 'US' },
    { code: '+44', country: 'United Kingdom', flag: '🇬🇧', iso: 'GB' },
    { code: '+971', country: 'United Arab Emirates', flag: '🇦🇪', iso: 'AE' },
    { code: '+61', country: 'Australia', flag: '🇦🇺', iso: 'AU' },
    { code: '+65', country: 'Singapore', flag: '🇸🇬', iso: 'SG' },
    { code: '+64', country: 'New Zealand', flag: '🇳🇿', iso: 'NZ' },
    { code: '+974', country: 'Qatar', flag: '🇶🇦', iso: 'QA' },
    { code: '+966', country: 'Saudi Arabia', flag: '🇸🇦', iso: 'SA' },
    { code: '+968', country: 'Oman', flag: '🇴🇲', iso: 'OM' },
    { code: '+965', country: 'Kuwait', flag: '🇰🇼', iso: 'KW' },
    { code: '+973', country: 'Bahrain', flag: '🇧🇭', iso: 'BH' },
    { code: '+60', country: 'Malaysia', flag: '🇲🇾', iso: 'MY' },
    { code: '+62', country: 'Indonesia', flag: '🇮🇩', iso: 'ID' },
    { code: '+66', country: 'Thailand', flag: '🇹🇭', iso: 'TH' },
    { code: '+49', country: 'Germany', flag: '🇩🇪', iso: 'DE' },
    { code: '+33', country: 'France', flag: '🇫🇷', iso: 'FR' },
    { code: '+39', country: 'Italy', flag: '🇮🇹', iso: 'IT' },
    { code: '+34', country: 'Spain', flag: '🇪🇸', iso: 'ES' },
    { code: '+41', country: 'Switzerland', flag: '🇨🇭', iso: 'CH' },
    { code: '+31', country: 'Netherlands', flag: '🇳🇱', iso: 'NL' },
    { code: '+81', country: 'Japan', flag: '🇯🇵', iso: 'JP' },
    { code: '+82', country: 'South Korea', flag: '🇰🇷', iso: 'KR' },
    { code: '+86', country: 'China', flag: '🇨🇳', iso: 'CN' },
    { code: '+27', country: 'South Africa', flag: '🇿🇦', iso: 'ZA' },
    { code: '+94', country: 'Sri Lanka', flag: '🇱🇰', iso: 'LK' },
    { code: '+977', country: 'Nepal', flag: '🇳🇵', iso: 'NP' },
    { code: '+880', country: 'Bangladesh', flag: '🇧🇩', iso: 'BD' },
];

export function parsePhoneNumber(val, defaultCountry = '+91') {
    if (!val || typeof val !== 'string') {
        return { countryCode: defaultCountry, nationalNumber: '' };
    }
    const clean = val.trim();
    if (!clean.startsWith('+')) {
        return { countryCode: defaultCountry, nationalNumber: clean };
    }

    // Match against longest country code first (e.g. +971 before +9)
    const sorted = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
    for (const c of sorted) {
        if (clean.startsWith(c.code)) {
            const remainder = clean.slice(c.code.length).trim();
            return { countryCode: c.code, nationalNumber: remainder };
        }
    }

    return { countryCode: defaultCountry, nationalNumber: clean };
}

export const PhoneInput = ({
    value = '',
    onChange,
    onBlur,
    defaultCountry = '+91',
    placeholder = '98888 55555',
    className = '',
    required = false,
    disabled = false,
    error = null,
}) => {
    const parsed = parsePhoneNumber(value, defaultCountry);
    const [countryCode, setCountryCode] = useState(parsed.countryCode);
    const [nationalNumber, setNationalNumber] = useState(parsed.nationalNumber);

    // Sync state if value prop changes externally (e.g. form reset or loading existing profile)
    useEffect(() => {
        const next = parsePhoneNumber(value, defaultCountry);
        setCountryCode(next.countryCode);
        setNationalNumber(next.nationalNumber);
    }, [value, defaultCountry]);

    const notifyChange = (newCode, newNumber) => {
        const trimmedNumber = newNumber.trim();
        if (!trimmedNumber) {
            onChange?.('');
        } else {
            onChange?.(`${newCode} ${trimmedNumber}`);
        }
    };

    const handleCountryChange = (e) => {
        const newCode = e.target.value;
        setCountryCode(newCode);
        notifyChange(newCode, nationalNumber);
    };

    const handleNumberChange = (e) => {
        const raw = e.target.value;

        // If user pastes full number with country code like "+971 50 123 4567"
        if (raw.trim().startsWith('+')) {
            const p = parsePhoneNumber(raw, countryCode);
            setCountryCode(p.countryCode);
            setNationalNumber(p.nationalNumber);
            notifyChange(p.countryCode, p.nationalNumber);
            return;
        }

        // Allow digits, spaces, and hyphens only
        const sanitized = raw.replace(/[^\d\s\-]/g, '');
        setNationalNumber(sanitized);
        notifyChange(countryCode, sanitized);
    };

    const selectedCountry = COUNTRY_CODES.find((c) => c.code === countryCode) || COUNTRY_CODES[0];

    return (
        <div className="w-full">
            <div
                className={`flex items-center rounded-xl border ${
                    error
                        ? 'border-rose-500 focus-within:border-rose-500 focus-within:ring-1 focus-within:ring-rose-500'
                        : 'border-slate-300 dark:border-slate-800 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500'
                } bg-white dark:bg-slate-950 transition-all overflow-hidden ${className}`}
            >
                {/* Country Selector Dropdown Trigger: displays compact "IN (+91)" on the input */}
                <div className="relative border-r border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors shrink-0 flex items-center px-3 py-2.5 cursor-pointer group">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap select-none">
                        {selectedCountry.iso} ({selectedCountry.code})
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 ml-1.5 transition-colors pointer-events-none" />

                    {/* Native select overlay shows full country names in the dropdown list */}
                    <select
                        value={countryCode}
                        onChange={handleCountryChange}
                        disabled={disabled}
                        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                        title="Select country code (Default: India +91)"
                    >
                        {COUNTRY_CODES.map((c) => (
                            <option
                                key={`${c.iso}-${c.code}`}
                                value={c.code}
                                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white py-1"
                            >
                                {c.flag} {c.country} ({c.code})
                            </option>
                        ))}
                    </select>
                </div>

                {/* National Number Input */}
                <input
                    type="tel"
                    placeholder={placeholder}
                    value={nationalNumber}
                    onChange={handleNumberChange}
                    onBlur={onBlur}
                    disabled={disabled}
                    required={required}
                    className="w-full bg-transparent px-3 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
                />
            </div>
            {error && (
                <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">{error}</p>
            )}
        </div>
    );
};

export default PhoneInput;
