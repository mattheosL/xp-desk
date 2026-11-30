export function ProfileHeaderIcon({ size = 50 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.85} viewBox="0 0 30 24" aria-hidden="true">
      <circle cx="10" cy="6.5" r="4.5" fill="#f7c88f" stroke="#b07a3c" />
      <circle cx="20" cy="6.5" r="4.5" fill="#f7c88f" stroke="#b07a3c" />
      <path d="M2 22c0-6 3.5-9 8-9s8 3 8 9z" fill="#3b78d8" stroke="#244f9a" />
      <path d="M12 22c0-6 3.5-9 8-9s8 3 8 9z" fill="#3fae4f" stroke="#277c33" />
    </svg>
  );
}

export function DefaultAvatarSvg() {
  return (
    <svg width="110" height="92" viewBox="0 0 30 24" aria-hidden="true">
      <defs>
        <radialGradient id="xpBlueUser" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#9ec9ff" />
          <stop offset="60%" stopColor="#3578e5" />
          <stop offset="100%" stopColor="#1b499e" />
        </radialGradient>
        <radialGradient id="xpGreenUser" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#b2f086" />
          <stop offset="60%" stopColor="#4eb837" />
          <stop offset="100%" stopColor="#267318" />
        </radialGradient>
      </defs>
      <circle cx="10" cy="6.8" r="4.3" fill="url(#xpBlueUser)" />
      <path d="M2 22c0-5.8 3.5-8.8 8-8.8s8 3 8 8.8z" fill="url(#xpBlueUser)" />
      <circle cx="20" cy="6.8" r="4.3" fill="url(#xpGreenUser)" />
      <path d="M12 22c0-5.8 3.5-8.8 8-8.8s8 3 8 8.8z" fill="url(#xpGreenUser)" />
    </svg>
  );
}

export function SmallUserIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="7.5" r="5" fill="#f7c88f" stroke="#a8743a" />
      <path d="M3 23c0-6 4-9.5 9-9.5s9 3.5 9 9.5z" fill="#7db4ff" stroke="#1d4ea6" />
    </svg>
  );
}

export function CalendarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="4" width="20" height="18" rx="2" fill="#fff" stroke="#7f9db9" />
      <rect x="2" y="4" width="20" height="5" fill="#d9453a" />
      <path
        d="M6 12h3v3H6zm4.5 0h3v3h-3zm4.5 0h3v3h-3zM6 16.5h3v3H6zm4.5 0h3v3h-3z"
        fill="#6b7a90"
      />
    </svg>
  );
}

export function StarIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2l2.9 6.1L22 9l-5 4.8L18.2 21 12 17.6 5.8 21 7 13.8 2 9l7.1-.9z"
        fill="#ffd43b"
        stroke="#c48a10"
      />
    </svg>
  );
}

export function PencilIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 17.2V21h3.8L18.8 9l-3.8-3.8L3 17.2z" fill="#f5b841" stroke="#8a5a10" />
      <path d="M16.2 4l3.8 3.8 1.7-1.7-3.8-3.8z" fill="#e06666" />
    </svg>
  );
}

export function KeyIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="8" cy="9" r="5" fill="#ffd43b" stroke="#9c6f10" strokeWidth="1.6" />
      <circle cx="7" cy="8" r="1.5" fill="#fff" />
      <path
        d="M12 12l9 9v-3h-2v-2h-2v-2l-2.5-2.5"
        fill="#ffd43b"
        stroke="#9c6f10"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function GearIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4" fill="#9ec5fe" stroke="#2b5ca8" strokeWidth="2" />
      <path
        d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"
        stroke="#2b5ca8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function InfoCircleIcon({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#2f6fd6" stroke="#1d4ea6" />
      <circle cx="12" cy="6.8" r="1.6" fill="#fff" />
      <path d="M10 10.5h3v7h1.5v1.5h-5v-1.5H11v-5.5h-1z" fill="#fff" />
    </svg>
  );
}

export function StatsBarIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="11" width="4" height="10" fill="#ffd43b" />
      <rect x="10" y="6" width="4" height="15" fill="#69db7c" />
      <rect x="17" y="3" width="4" height="18" fill="#ff8787" />
    </svg>
  );
}

export function FolderStatIcon({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.77} viewBox="0 0 32 24" aria-hidden="true">
      <path d="M1.5 3.5h9l2.5 2.5h17.5v16.5h-29z" fill="#e0a21f" stroke="#b9801a" />
      <path d="M1.5 8.5h29v14h-29z" fill="#fdd660" stroke="#b9801a" />
    </svg>
  );
}

export function ClipboardStatIcon({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 28 32" aria-hidden="true">
      <rect
        x="3"
        y="4"
        width="22"
        height="25"
        rx="2"
        fill="#e7f5ff"
        stroke="#4a7ebb"
        strokeWidth="1.6"
      />
      <rect x="9" y="2" width="10" height="4" rx="1" fill="#7f9db9" />
      <path
        d="M7 11l2 2 3-3M7 17l2 2 3-3M7 23l2 2 3-3"
        stroke="#2f9e44"
        strokeWidth="1.8"
        fill="none"
      />
      <path d="M14 12h7M14 18h7M14 24h7" stroke="#4a7ebb" strokeWidth="1.6" />
    </svg>
  );
}

export function CheckStatIcon({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#51cf66" stroke="#2b8a3e" strokeWidth="1.4" />
      <path
        d="M7 12.5l3.5 3.5 6.5-7"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}