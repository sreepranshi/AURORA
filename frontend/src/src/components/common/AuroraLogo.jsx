export function AuroraLogo({ size = 28, strokeWidth = 1.75, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M14 2.5L24 7.5V14.5C24 20.1 19.7 24.8 14 26C8.3 24.8 4 20.1 4 14.5V7.5L14 2.5Z"
        stroke="#5FF3EC"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path
        d="M14 7.5L19.5 18.5H8.5L14 7.5Z"
        fill="#38D6D0"
        fillOpacity="0.22"
        stroke="#74D8C5"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
