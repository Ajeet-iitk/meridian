const STEPS = [
  {
    number: '01',
    title: 'Add your cities',
    body: 'Search 140+ hubs or any time zone on earth. The first city anchors the day; star another to re-centre the board around it.',
  },
  {
    number: '02',
    title: 'Find the overlap',
    body: 'Green slots are working hours. Meridian scans the whole day, finds where the most people are fully free, and ranks the best windows.',
  },
  {
    number: '03',
    title: 'Send one link',
    body: 'Copy a ready-to-send invite with every local time and date — or share a link that restores this exact plan for the whole team.',
  },
];

export function HowItWorks() {
  return (
    <section className="how" id="how-it-works" aria-labelledby="how-title">
      <div className="how-head">
        <div>
          <p className="eyebrow eyebrow--ink">How it works</p>
          <h2 className="section-title how-title" id="how-title">
            From &ldquo;when works?&rdquo; to <em>sent</em> in three steps.
          </h2>
        </div>
        <p className="how-intro">
          Built for distributed teams, long-distance friendships and anyone who has ever typed
          &ldquo;wait, what time is that for me?&rdquo; into a group chat.
        </p>
      </div>

      <ol className="steps">
        {STEPS.map((step) => (
          <li className="step" key={step.number}>
            <span className="step-number" aria-hidden="true">
              {step.number}
            </span>
            <div className="step-copy">
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
