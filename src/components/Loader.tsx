import { useEffect, useState } from 'react';

const STEPS_UPLOAD = [
  'Reading your policy document…',
  'Identifying insurer, plan and sum insured…',
  'Searching current Indian policies on the web…',
  'Comparing your cover against the market…',
  'Finding better alternatives and premiums…',
  'Writing your report…',
];

const STEPS_RECO = [
  'Assessing the right sum insured for your family…',
  'Searching current Indian health policies on the web…',
  'Shortlisting the best plans for your city…',
  'Fetching realistic premium ranges…',
  'Comparing what is and isn’t covered…',
  'Writing your report…',
];

export default function Loader({ reviewing }: { reviewing: boolean }) {
  const steps = reviewing ? STEPS_UPLOAD : STEPS_RECO;
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setI((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 4500);
    return () => clearInterval(id);
  }, [steps.length]);
  return (
    <div className="card card-pad">
      <div className="loader">
        <div className="spinner" />
        <div className="steps">{steps[i]}</div>
      </div>
    </div>
  );
}
