'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, AlertTriangle, MapPin } from 'lucide-react';
import { LOCATION_DATA, OTHER_OPTION, parseBirthPlaceParts } from '@/lib/locations';
import { useHydrated } from './useHydrated';

export interface BirthProfileClientData {
  birthDate: string;
  birthTime: string | null;
  timeCertainty: 'exact' | 'approximate' | 'unknown';
  birthPlace: string;
  latitude: number;
  longitude: number;
  timezone: string;
  timezoneConfirmed: boolean;
  notes: string | null;
}

const QUICK_PRESETS = [
  { label: 'Mumbai', country: 'India', state: 'Maharashtra', city: 'Mumbai' },
  { label: 'New Delhi', country: 'India', state: 'Delhi', city: 'New Delhi' },
  { label: 'Bengaluru', country: 'India', state: 'Karnataka', city: 'Bengaluru' },
  { label: 'Kolkata', country: 'India', state: 'West Bengal', city: 'Kolkata' },
];

export function BirthProfileForm({
  initialProfile,
  hasBirthConsent,
  redirectToAfterSave,
}: {
  initialProfile: BirthProfileClientData | null;
  hasBirthConsent: boolean;
  redirectToAfterSave?: string;
}) {
  const router = useRouter();
  const initialParts = useMemo(
    () =>
      parseBirthPlaceParts(initialProfile?.birthPlace ?? 'Mumbai, Maharashtra, India'),
    [initialProfile?.birthPlace],
  );

  const initCountryKnown = LOCATION_DATA.some((c) => c.name === initialParts.country);
  const initStateKnown =
    initCountryKnown &&
    LOCATION_DATA.find((c) => c.name === initialParts.country)?.states.some(
      (s) => s.name === initialParts.state,
    );
  const initCityKnown =
    initStateKnown &&
    LOCATION_DATA.find((c) => c.name === initialParts.country)
      ?.states.find((s) => s.name === initialParts.state)
      ?.cities.some((city) => city.name === initialParts.city);

  const [birthDate, setBirthDate] = useState(initialProfile?.birthDate ?? '1994-05-14');
  const [timeCertainty, setTimeCertainty] = useState<'exact' | 'approximate' | 'unknown'>(
    initialProfile?.timeCertainty ?? 'exact',
  );
  const [birthTime, setBirthTime] = useState(initialProfile?.birthTime ?? '08:45');

  const [countrySelect, setCountrySelect] = useState(
    initCountryKnown ? initialParts.country : OTHER_OPTION,
  );
  const [customCountry, setCustomCountry] = useState(initCountryKnown ? '' : initialParts.country);

  const [stateSelect, setStateSelect] = useState(
    initStateKnown ? initialParts.state : OTHER_OPTION,
  );
  const [customState, setCustomState] = useState(initStateKnown ? '' : initialParts.state);

  const [citySelect, setCitySelect] = useState(initCityKnown ? initialParts.city : OTHER_OPTION);
  const [customCity, setCustomCity] = useState(initCityKnown ? '' : initialParts.city);

  const [knowExactCoords, setKnowExactCoords] = useState(false);
  const [latitude, setLatitude] = useState(String(initialProfile?.latitude ?? 19.076));
  const [longitude, setLongitude] = useState(String(initialProfile?.longitude ?? 72.8777));
  const [timezone, setTimezone] = useState(initialProfile?.timezone ?? 'Asia/Kolkata');
  const [timezoneConfirmed, setTimezoneConfirmed] = useState(
    initialProfile?.timezoneConfirmed ?? false,
  );
  const [notes, setNotes] = useState(initialProfile?.notes ?? '');
  const [grantBirthDataConsent, setGrantBirthDataConsent] = useState(hasBirthConsent);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const hydrated = useHydrated();

  const activeCountryObj = LOCATION_DATA.find((c) => c.name === countrySelect);
  const availableStates = activeCountryObj?.states ?? [];
  const activeStateObj = availableStates.find((s) => s.name === stateSelect);
  const availableCities = activeStateObj?.cities ?? [];
  const activeCityObj = availableCities.find((c) => c.name === citySelect);

  const resolvedCountry =
    countrySelect === OTHER_OPTION ? customCountry.trim() : countrySelect;
  const resolvedState = stateSelect === OTHER_OPTION ? customState.trim() : stateSelect;
  const resolvedCity = citySelect === OTHER_OPTION ? customCity.trim() : citySelect;
  const composedBirthPlace = [resolvedCity, resolvedState, resolvedCountry]
    .filter(Boolean)
    .join(', ');

  function applyQuickPreset(preset: (typeof QUICK_PRESETS)[number]) {
    const cObj = LOCATION_DATA.find((c) => c.name === preset.country);
    const sObj = cObj?.states.find((s) => s.name === preset.state);
    const cityObj = sObj?.cities.find((ct) => ct.name === preset.city);
    setCountrySelect(preset.country);
    setCustomCountry('');
    setStateSelect(preset.state);
    setCustomState('');
    setCitySelect(preset.city);
    setCustomCity('');
    if (cityObj) {
      setLatitude(String(cityObj.lat));
      setLongitude(String(cityObj.lon));
      setTimezone(cityObj.tz);
    }
    setTimezoneConfirmed(false);
  }

  function handleCountryChange(nextCountry: string) {
    setCountrySelect(nextCountry);
    setTimezoneConfirmed(false);
    if (nextCountry === OTHER_OPTION) {
      setStateSelect(OTHER_OPTION);
      setCitySelect(OTHER_OPTION);
      return;
    }
    const cObj = LOCATION_DATA.find((c) => c.name === nextCountry);
    if (cObj) {
      const firstState = cObj.states[0];
      if (firstState) {
        setStateSelect(firstState.name);
        setCustomState('');
        const firstCity = firstState.cities[0];
        if (firstCity) {
          setCitySelect(firstCity.name);
          setCustomCity('');
          setLatitude(String(firstCity.lat));
          setLongitude(String(firstCity.lon));
          setTimezone(firstCity.tz);
        } else {
          setCitySelect(OTHER_OPTION);
          setLatitude(String(firstState.defaultLat));
          setLongitude(String(firstState.defaultLon));
          setTimezone(firstState.defaultTz);
        }
      } else {
        setStateSelect(OTHER_OPTION);
        setCitySelect(OTHER_OPTION);
        setLatitude(String(cObj.defaultLat));
        setLongitude(String(cObj.defaultLon));
        setTimezone(cObj.defaultTz);
      }
    }
  }

  function handleStateChange(nextState: string) {
    setStateSelect(nextState);
    setTimezoneConfirmed(false);
    if (nextState === OTHER_OPTION) {
      setCitySelect(OTHER_OPTION);
      if (activeCountryObj) {
        setLatitude(String(activeCountryObj.defaultLat));
        setLongitude(String(activeCountryObj.defaultLon));
        setTimezone(activeCountryObj.defaultTz);
      }
      return;
    }
    const sObj = availableStates.find((s) => s.name === nextState);
    if (sObj) {
      const firstCity = sObj.cities[0];
      if (firstCity) {
        setCitySelect(firstCity.name);
        setCustomCity('');
        setLatitude(String(firstCity.lat));
        setLongitude(String(firstCity.lon));
        setTimezone(firstCity.tz);
      } else {
        setCitySelect(OTHER_OPTION);
        setLatitude(String(sObj.defaultLat));
        setLongitude(String(sObj.defaultLon));
        setTimezone(sObj.defaultTz);
      }
    }
  }

  function handleCityChange(nextCity: string) {
    setCitySelect(nextCity);
    if (nextCity === OTHER_OPTION) {
      if (activeStateObj) {
        setLatitude(String(activeStateObj.defaultLat));
        setLongitude(String(activeStateObj.defaultLon));
        setTimezone(activeStateObj.defaultTz);
      }
      return;
    }
    const cityObj = availableCities.find((ct) => ct.name === nextCity);
    if (cityObj) {
      setLatitude(String(cityObj.lat));
      setLongitude(String(cityObj.lon));
      setTimezone(cityObj.tz);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSavedNotice(null);

    if (!resolvedCountry) {
      setError('Please select or enter a country.');
      return;
    }
    if (!resolvedCity) {
      setError('Please select or enter a city/town.');
      return;
    }

    const latNum = Number(latitude);
    const lonNum = Number(longitude);
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) {
      setError('Latitude and longitude must be valid numbers.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/profile/birth', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          birthDate,
          timeCertainty,
          birthTime: timeCertainty === 'unknown' ? null : birthTime,
          birthPlace: composedBirthPlace,
          latitude: latNum,
          longitude: lonNum,
          timezone,
          timezoneConfirmed,
          notes: notes || null,
          grantBirthDataConsent,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Could not save birth profile.');
        return;
      }

      setSavedNotice('Birth profile saved with explicit timezone & privacy consent metadata.');
      router.refresh();
      if (redirectToAfterSave) {
        router.push(redirectToAfterSave);
      }
    } catch {
      setError('Network error while saving birth profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Vedic Birth Profile Details</h2>
          <p className="text-xs text-slate-600">
            Stored privately for chart calculations only. Never collect PAN, bank, or broker logins.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyQuickPreset(preset)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="birthDate" className="block text-sm font-medium text-slate-700">
            Birth date
          </label>
          <input
            id="birthDate"
            name="birthDate"
            type="date"
            required
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="timeCertainty" className="block text-sm font-medium text-slate-700">
            Birth time accuracy
          </label>
          <select
            id="timeCertainty"
            name="timeCertainty"
            value={timeCertainty}
            onChange={(e) =>
              setTimeCertainty(e.target.value as 'exact' | 'approximate' | 'unknown')
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="exact">Exact recorded local time</option>
            <option value="approximate">Approximate local time</option>
            <option value="unknown">Unknown birth time</option>
          </select>
        </div>

        <div>
          <label htmlFor="birthTime" className="block text-sm font-medium text-slate-700">
            Local birth time (24h HH:MM)
          </label>
          <input
            id="birthTime"
            name="birthTime"
            type="time"
            disabled={timeCertainty === 'unknown'}
            required={timeCertainty !== 'unknown'}
            value={timeCertainty === 'unknown' ? '' : birthTime}
            onChange={(e) => setBirthTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums disabled:bg-slate-100 disabled:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>
      </div>

      {/* Separate Country / State / City selectors */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="country" className="block text-sm font-medium text-slate-700">
            Country
          </label>
          <select
            id="country"
            name="country"
            value={countrySelect}
            onChange={(e) => handleCountryChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            {LOCATION_DATA.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
            <option value={OTHER_OPTION}>Other (enter manually)</option>
          </select>
          {countrySelect === OTHER_OPTION && (
            <input
              type="text"
              required
              aria-label="Custom country"
              value={customCountry}
              onChange={(e) => setCustomCountry(e.target.value)}
              placeholder="Enter country"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          )}
        </div>

        <div>
          <label htmlFor="state" className="block text-sm font-medium text-slate-700">
            State / Province
          </label>
          <select
            id="state"
            name="state"
            value={stateSelect}
            onChange={(e) => handleStateChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            {availableStates.map((s) => (
              <option key={s.name} value={s.name}>
                {s.name}
              </option>
            ))}
            <option value={OTHER_OPTION}>Other (enter manually)</option>
          </select>
          {stateSelect === OTHER_OPTION && (
            <input
              type="text"
              aria-label="Custom state or province"
              value={customState}
              onChange={(e) => setCustomState(e.target.value)}
              placeholder="Enter state/province (optional)"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          )}
        </div>

        <div>
          <label htmlFor="city" className="block text-sm font-medium text-slate-700">
            City / Town
          </label>
          <select
            id="city"
            name="city"
            value={citySelect}
            onChange={(e) => handleCityChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            {availableCities.map((ct) => (
              <option key={ct.name} value={ct.name}>
                {ct.name}
              </option>
            ))}
            <option value={OTHER_OPTION}>Other (enter manually)</option>
          </select>
          {citySelect === OTHER_OPTION && (
            <input
              type="text"
              required
              aria-label="Custom city or town"
              value={customCity}
              onChange={(e) => setCustomCity(e.target.value)}
              placeholder="Enter city/town"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          )}
        </div>
      </div>

      {/* Optional Latitude & Longitude */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={knowExactCoords}
              onChange={(e) => setKnowExactCoords(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>I know the exact latitude &amp; longitude (optional)</span>
          </label>

          <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 tabular-nums">
            <MapPin className="h-3.5 w-3.5 text-indigo-600" />
            {activeCityObj
              ? `Auto-filled from ${activeCityObj.name}: ${latitude}°, ${longitude}°`
              : `Default reference: ${latitude}°, ${longitude}°`}
          </span>
        </div>

        {knowExactCoords && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="latitude" className="block text-sm font-medium text-slate-700">
                Latitude (-90 to 90, optional)
              </label>
              <input
                id="latitude"
                name="latitude"
                type="number"
                step="0.0001"
                min={-90}
                max={90}
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="longitude" className="block text-sm font-medium text-slate-700">
                Longitude (-180 to 180, optional)
              </label>
              <input
                id="longitude"
                name="longitude"
                type="number"
                step="0.0001"
                min={-180}
                max={180}
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      <div>
        <label htmlFor="timezone" className="block text-sm font-medium text-slate-700">
          IANA Timezone (e.g. Asia/Kolkata — never ambiguous IST)
        </label>
        <input
          id="timezone"
          name="timezone"
          type="text"
          required
          value={timezone}
          onChange={(e) => setTimezone(e.target.value)}
          placeholder="Asia/Kolkata"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="notes" className="block text-sm font-medium text-slate-700">
          Time-source notes (optional)
        </label>
        <input
          id="notes"
          name="notes"
          type="text"
          maxLength={400}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Hospital birth certificate"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
        <label className="flex items-start gap-2.5">
          <input
            id="timezoneConfirmed"
            name="timezoneConfirmed"
            type="checkbox"
            checked={timezoneConfirmed}
            onChange={(e) => setTimezoneConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            I confirm that the local birth time and historical IANA timezone (
            <strong>{timezone || 'unspecified'}</strong>) reflect{' '}
            <strong>{composedBirthPlace || 'the birthplace'}</strong> on the date of birth.
          </span>
        </label>

        <label className="flex items-start gap-2.5">
          <input
            id="grantBirthDataConsent"
            name="grantBirthDataConsent"
            type="checkbox"
            checked={grantBirthDataConsent}
            onChange={(e) => setGrantBirthDataConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            I explicitly consent (DPDP purpose: <code>birth_data_processing</code>) to storing my
            birth details solely for educational Vedic chart calculations. You may withdraw consent
            or delete this profile anytime in Settings.
          </span>
        </label>
      </div>

      <button
        type="submit"
        disabled={!hydrated || saving}
        className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {saving ? 'Saving birth profile...' : 'Save Birth Profile'}
      </button>
    </form>
  );
}
