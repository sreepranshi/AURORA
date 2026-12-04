export function GeometricGridBackground() {
  return (
    <svg
      className="pointer-events-none fixed inset-0 w-full h-full opacity-20"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <pattern id="aurora-grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path
            d="M 48 0 L 0 0 0 48"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.75"
            className="text-outline-variant"
          />
        </pattern>
        <radialGradient id="aurora-radial" cx="50%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#38D6D0" stopOpacity="0.16" />
          <stop offset="65%" stopColor="#08151A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#aurora-grid)" />
      <rect width="100%" height="100%" fill="url(#aurora-radial)" />
    </svg>
  );
}
