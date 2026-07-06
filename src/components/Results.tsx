import type {
  AnalysisResult,
  GroundingSource,
  PolicyDetail,
} from '@/types';

function Bullets({
  items,
  kind,
}: {
  items?: string[];
  kind: 'cov' | 'notcov' | 'plain';
}) {
  if (!items?.length) return null;
  return (
    <ul className={`bullets ${kind}`}>
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}

function PolicyCard({ p, rank }: { p: PolicyDetail; rank?: number }) {
  return (
    <div className="policy-card-wrap">
      {rank != null && <div className="rank">{rank}</div>}
      <div className="card card-pad policy-card">
        <div>
          <div className="insurer">{p.insurer}</div>
          <h3>{p.planName}</h3>
        </div>

        <div className="premium-row">
          {p.suggestedSumInsuredLakhs && (
            <div className="stat">
              <div className="k">Sum insured</div>
              <div className="v">₹{p.suggestedSumInsuredLakhs} lakh</div>
            </div>
          )}
          {p.approxAnnualPremium && (
            <div className="stat">
              <div className="k">Approx premium / yr</div>
              <div className="v">{p.approxAnnualPremium}</div>
            </div>
          )}
        </div>

        {p.keyStrengths?.length ? (
          <div>
            <div className="mini-label">Why it stands out</div>
            <Bullets items={p.keyStrengths} kind="plain" />
          </div>
        ) : null}

        <div className="grid-two">
          <div>
            <div className="mini-label">Covered</div>
            <Bullets items={p.whatsCovered} kind="cov" />
          </div>
          <div>
            <div className="mini-label">Not covered / watch-outs</div>
            <Bullets items={p.whatsNotCovered} kind="notcov" />
          </div>
        </div>

        {(p.whyRecommended || p.bestFor) && (
          <div className="best-for">👍 {p.whyRecommended || p.bestFor}</div>
        )}
      </div>
    </div>
  );
}

function Sources({ sources }: { sources: GroundingSource[] }) {
  if (!sources.length) return null;
  return (
    <>
      <div className="section-label">Sources (via live web search)</div>
      <div className="sources">
        {sources.slice(0, 12).map((s, i) => (
          <a
            key={i}
            className="source-chip"
            href={s.uri}
            target="_blank"
            rel="noreferrer noopener"
            title={s.title}
          >
            🔗 {s.title}
          </a>
        ))}
      </div>
    </>
  );
}

export default function Results({
  result,
  sources,
  customerName,
}: {
  result: AnalysisResult;
  sources: GroundingSource[];
  customerName: string;
}) {
  const first = customerName.trim().split(/\s+/)[0];

  return (
    <div className="stack">
      {/* Right sum assured hero */}
      <div className="sum-hero">
        <div style={{ fontSize: 13, opacity: 0.9, fontWeight: 600 }}>
          {first ? `${first}, your right sum insured` : 'Your right sum insured'}
        </div>
        <div className="amt">{result.rightSumAssured.amount}</div>
        {result.kind === 'review' && (
          <span
            className={`verdict-pill verdict-${result.rightSumAssured.verdict}`}
            style={{ marginBottom: 8 }}
          >
            Current cover: {result.rightSumAssured.verdict}
          </span>
        )}
        <div className="why">{result.rightSumAssured.reasoning}</div>
      </div>

      {result.kind === 'review' ? (
        <ReviewBody result={result} />
      ) : (
        <RecommendationBody result={result} />
      )}

      <Sources sources={sources} />

      {result.disclaimer && <div className="disclaimer">⚠️ {result.disclaimer}</div>}
    </div>
  );
}

function RecommendationBody({
  result,
}: {
  result: Extract<AnalysisResult, { kind: 'recommendation' }>;
}) {
  return (
    <>
      <div className="section-label">Top {result.topPolicies.length} policies for you</div>
      <div className="policy-grid">
        {result.topPolicies.map((p, i) => (
          <PolicyCard key={i} p={p} rank={i + 1} />
        ))}
      </div>

      {result.howToChoose?.length ? (
        <div className="card card-pad">
          <div className="mini-label">How to choose</div>
          <Bullets items={result.howToChoose} kind="plain" />
        </div>
      ) : null}
    </>
  );
}

function ReviewBody({
  result,
}: {
  result: Extract<AnalysisResult, { kind: 'review' }>;
}) {
  const d = result.detectedPolicy;
  const detected = [
    ['Insurer', d.insurer],
    ['Plan', d.planName],
    ['Sum insured', d.currentSumInsured],
    ['Premium', d.premium],
    ['Members', d.membersCovered],
  ].filter(([, v]) => v);

  return (
    <>
      {detected.length > 0 && (
        <div className="card card-pad">
          <div className="mini-label">What we read from your policy</div>
          <div className="detected-grid">
            {detected.map(([k, v]) => (
              <div className="stat" key={k}>
                <div className="k">{k}</div>
                <div className="v">{v}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid-two">
        <div className="card card-pad">
          <div className="mini-label">What’s good about your policy</div>
          <Bullets items={result.goodAboutPolicy} kind="cov" />
        </div>
        <div className="card card-pad">
          <div className="mini-label">
            Gaps vs better policies in the market
          </div>
          <div className="gap-table">
            {result.gapsVsMarket.map((g, i) => (
              <div className="gap-row" key={i}>
                <div className="feat">{g.feature}</div>
                <div className="avail">{g.availableInOtherPolicies}</div>
                {g.premiumImpact && <div className="impact">{g.premiumImpact}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="section-label">Alternative & complementary policies</div>
      <div className="policy-grid">
        {result.alternatives.map((p, i) => (
          <PolicyCard key={i} p={p} />
        ))}
      </div>
    </>
  );
}
