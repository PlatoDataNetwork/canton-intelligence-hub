// Full-page loading state: a spinning Infiniti mark centred on screen.
export function PageLoader() {
  return (
    <div className="ci-page-loader" role="status" aria-label="Loading">
      <svg viewBox="0 0 100 50" width="84" height="42" aria-hidden="true">
        <path className="ci-inf-track" d="M25 25c0-9 7-15 15-10l20 20c8 5 15-1 15-10s-7-15-15-10L40 35c-8 5-15-1-15-10z" />
        <path className="ci-inf-run" d="M25 25c0-9 7-15 15-10l20 20c8 5 15-1 15-10s-7-15-15-10L40 35c-8 5-15-1-15-10z" pathLength="100" />
      </svg>
    </div>
  );
}
