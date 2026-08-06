import { useState } from 'react';
import type { AnalysisResult } from '@/types';

// Build a plain-text summary of the report for WhatsApp / email sharing.
function summarize(result: AnalysisResult, customerName: string): string {
  const who = customerName.trim().split(/\s+/)[0] || 'there';
  const lines: string[] = [];
  lines.push(`KnowMyPolicy — insurance analysis for ${who}`);
  lines.push('');
  lines.push(`Right sum insured: ${result.rightSumAssured.amount}`);
  lines.push(result.rightSumAssured.reasoning);
  lines.push('');

  if (result.kind === 'review') {
    lines.push(`Current cover verdict: ${result.rightSumAssured.verdict.toUpperCase()}`);
    if (result.goodAboutPolicy?.length) {
      lines.push('');
      lines.push('What’s good about your policy:');
      result.goodAboutPolicy.slice(0, 4).forEach((g) => lines.push(`• ${g}`));
    }
    if (result.gapsVsMarket?.length) {
      lines.push('');
      lines.push('Gaps vs the market:');
      result.gapsVsMarket
        .slice(0, 4)
        .forEach((g) => lines.push(`• ${g.feature} — better in: ${g.availableInOtherPolicies}`));
    }
    if (result.alternatives?.length) {
      lines.push('');
      lines.push('Alternatives to consider:');
      result.alternatives
        .slice(0, 4)
        .forEach((p) => lines.push(`• ${p.insurer} ${p.planName}${p.approxAnnualPremium ? ` (${p.approxAnnualPremium}/yr)` : ''}`));
    }
  } else {
    lines.push('Top policies for you:');
    result.topPolicies.slice(0, 5).forEach((p, i) =>
      lines.push(
        `${i + 1}. ${p.insurer} ${p.planName}${p.approxAnnualPremium ? ` — ${p.approxAnnualPremium}/yr` : ''}`
      )
    );
  }

  lines.push('');
  lines.push('Analysed at ' + window.location.origin);
  lines.push('(Educational estimate — verify the brochure & consult an advisor.)');
  return lines.join('\n');
}

export default function Share({
  result,
  customerName,
}: {
  result: AnalysisResult;
  customerName: string;
}) {
  const [copied, setCopied] = useState(false);
  const text = summarize(result, customerName);

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(text)}`;
  const email =
    `mailto:?subject=${encodeURIComponent('My KnowMyPolicy insurance analysis')}` +
    `&body=${encodeURIComponent(text)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="share-bar">
      <a className="share-btn wa" href={whatsapp} target="_blank" rel="noreferrer noopener">
        <span aria-hidden>🟢</span> WhatsApp
      </a>
      <a className="share-btn email" href={email}>
        <span aria-hidden>✉️</span> Email
      </a>
      <button className="share-btn copy" onClick={copy} type="button">
        <span aria-hidden>{copied ? '✅' : '📋'}</span> {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
