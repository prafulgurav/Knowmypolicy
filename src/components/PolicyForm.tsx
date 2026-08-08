import { useEffect, useRef, useState } from 'react';
import type {
  CustomerProfile,
  FamilyComposition,
  UploadedPolicy,
} from '@/types';
import { FAMILY_OPTIONS } from '@/types';
import { lookupPincode, tierLabel } from '@/lib/pincode';
import FileUpload from './FileUpload';

interface Props {
  onSubmit: (profile: CustomerProfile, policy: UploadedPolicy | null) => void;
  disabled?: boolean;
  // 'existing' → policy upload is shown and required; 'new' → upload hidden.
  mode?: 'existing' | 'new';
}

type PinState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ok'; city: string; state: string; tier: CustomerProfile['tier'] }
  | { status: 'err'; message: string };

export default function PolicyForm({ onSubmit, disabled, mode }: Props) {
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [pincode, setPincode] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [tier, setTier] = useState<CustomerProfile['tier']>('tier2');
  const [family, setFamily] = useState<FamilyComposition>('self_spouse');
  const [income, setIncome] = useState(''); // digits only, ₹/month
  const [policy, setPolicy] = useState<UploadedPolicy | null>(null);
  const [pin, setPin] = useState<PinState>({ status: 'idle' });
  const [touched, setTouched] = useState(false);

  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-resolve city/state/tier from PIN code.
  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    if (!/^\d{6}$/.test(pincode)) {
      if (pincode.length > 0 && pincode.length < 6) setPin({ status: 'idle' });
      return;
    }
    setPin({ status: 'loading' });
    debounce.current = setTimeout(async () => {
      try {
        const info = await lookupPincode(pincode);
        setCity(info.city);
        setState(info.state);
        setTier(info.tier);
        setPin({
          status: 'ok',
          city: info.city,
          state: info.state,
          tier: info.tier,
        });
      } catch (e) {
        setPin({
          status: 'err',
          message: e instanceof Error ? e.message : 'Lookup failed.',
        });
      }
    }, 450);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [pincode]);

  const cityFilled = city.trim().length > 0;
  const uploadOk = mode !== 'existing' || policy != null;
  const valid =
    fullName.trim().length > 1 &&
    /^\d{4}-\d{2}-\d{2}$/.test(dob) &&
    /^\d{6}$/.test(pincode) &&
    cityFilled &&
    uploadOk;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    const monthlyIncome = income ? Number(income) : undefined;
    onSubmit(
      {
        fullName,
        dateOfBirth: dob,
        pincode,
        city,
        state,
        tier,
        family,
        monthlyIncome,
      },
      policy
    );
  }

  const incomeAnnualLakh = income ? (Number(income) * 12) / 100000 : 0;

  return (
    <form className="card card-pad" onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        <div className="field full">
          <label htmlFor="name">Full name</label>
          <input
            id="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Praful Gurav"
            autoComplete="name"
          />
          {touched && fullName.trim().length <= 1 && (
            <span className="pin-status err">Please enter your name.</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="dob">Date of birth</label>
          <input
            id="dob"
            type="date"
            value={dob}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setDob(e.target.value)}
          />
          {touched && !/^\d{4}-\d{2}-\d{2}$/.test(dob) && (
            <span className="pin-status err">
              Please select your date of birth.
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="pin">
            PIN code <span className="hint">— city fills in automatically</span>
          </label>
          <input
            id="pin"
            inputMode="numeric"
            maxLength={6}
            value={pincode}
            onChange={(e) =>
              setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="e.g. 411001"
          />
          <span className={`pin-status ${pin.status}`}>
            {pin.status === 'loading' && 'Looking up your city…'}
            {pin.status === 'ok' &&
              `📍 ${pin.city}, ${pin.state} · ${tierLabel(pin.tier)}`}
            {pin.status === 'err' && pin.message}
          </span>
        </div>

        <div className="field full">
          <label>Location</label>
          <div className="city-row">
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City / district"
              aria-label="City"
            />
            <input
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder="State"
              aria-label="State"
            />
          </div>
          {touched && !cityFilled && (
            <span className="pin-status err">
              Enter a PIN code or type your city.
            </span>
          )}
        </div>

        <div className="field full">
          <label htmlFor="income">
            Gross monthly income{' '}
            <span className="hint">
              — optional; helps size the right cover
            </span>
          </label>
          <div className="income-row">
            <span className="income-prefix">₹</span>
            <input
              id="income"
              inputMode="numeric"
              value={income ? Number(income).toLocaleString('en-IN') : ''}
              onChange={(e) =>
                setIncome(e.target.value.replace(/\D/g, '').slice(0, 9))
              }
              placeholder="e.g. 1,00,000 / month"
              aria-label="Gross monthly income in rupees"
            />
          </div>
          {incomeAnnualLakh > 0 && (
            <span className="pin-status ok">
              ≈ ₹{incomeAnnualLakh.toFixed(incomeAnnualLakh >= 10 ? 0 : 1)} lakh/year
              — we’ll ensure your cover protects it
            </span>
          )}
        </div>

        <div className="field full">
          <label>Who do you want to insure?</label>
          <div className="segmented">
            {FAMILY_OPTIONS.map((opt) => (
              <button
                type="button"
                key={opt.value}
                className={`seg${family === opt.value ? ' active' : ''}`}
                onClick={() => setFamily(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {mode !== 'new' && (
          <div className="field full">
            <label>
              Upload existing policy{' '}
              <span className="hint">
                {mode === 'existing'
                  ? '— required so we can review it in detail'
                  : '— optional; we’ll review it in detail'}
              </span>
            </label>
            <FileUpload value={policy} onChange={setPolicy} />
            {touched && mode === 'existing' && !policy && (
              <span className="pin-status err">
                Please upload your policy (PDF or image) to continue.
              </span>
            )}
          </div>
        )}
      </div>

      <div className="actions">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={disabled || !valid}
        >
          {policy ? 'Analyse my policy' : 'Get my recommendation'}
        </button>
        <span className="note">
          {policy
            ? 'We’ll review your uploaded policy and suggest better options.'
            : 'No policy yet? We’ll recommend the right cover and top 5 plans.'}
        </span>
      </div>
    </form>
  );
}
