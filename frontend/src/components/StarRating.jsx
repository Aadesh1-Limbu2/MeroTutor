export function StarDisplay({ rating = 0, size = 16 }) {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <span className="stars" role="img" aria-label={`${Number(rating || 0).toFixed(1)} out of 5 stars`} style={{ fontSize: `${size}px` }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= rounded ? "star on" : "star"} aria-hidden="true">★</span>
      ))}
    </span>
  );
}

export function StarInput({ value, onChange, label = "Rating" }) {
  return (
    <div className="star-input" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n === 1 ? "" : "s"}`}
          className={`star-btn ${n <= value ? "on" : ""}`}
          onClick={() => onChange(n)}
        >
          ★
        </button>
      ))}
    </div>
  );
}
