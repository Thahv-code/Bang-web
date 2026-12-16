import React from 'react';
import { CARD_NAMES, ROLES } from '../engine/constants.js';

export function BulletIcon({ filled = true, className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      {filled ? (
        <>
          <path
            d="M8 20h8v-9c0-3.5-2-7-4-8.5C10 4 8 7.5 8 11v9z"
            fill="url(#brassGrad)"
            stroke="#59330a"
            strokeWidth="1.4"
          />
          <rect x="7.2" y="17.5" width="9.6" height="3" rx="0.8" fill="#b45309" stroke="#451a03" strokeWidth="1" />
          <defs>
            <linearGradient id="brassGrad" x1="8" y1="3" x2="16" y2="20" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>
        </>
      ) : (
        <path
          d="M8 20h8v-9c0-3.5-2-7-4-8.5C10 4 8 7.5 8 11v9z"
          fill="rgba(255,255,255,0.06)"
          stroke="rgba(212,161,62,0.35)"
          strokeWidth="1.3"
          strokeDasharray="2 1.5"
        />
      )}
    </svg>
  );
}

export function SheriffStarIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2.2l2.4 5.1 5.6.7-4.1 3.9 1 5.5-4.9-2.7-4.9 2.7 1-5.5-4.1-3.9 5.6-.7L12 2.2z" />
      <circle cx="12" cy="1.8" r="1.1" />
      <circle cx="20.8" cy="8.1" r="1.1" />
      <circle cx="17.4" cy="18.3" r="1.1" />
      <circle cx="6.6" cy="18.3" r="1.1" />
      <circle cx="3.2" cy="8.1" r="1.1" />
    </svg>
  );
}

export function RoleEmblem({ role, className = 'w-4 h-4' }) {
  switch (role) {
    case ROLES.SHERIFF:
      return <SheriffStarIcon className={`${className} text-amber-300`} />;
    case ROLES.DEPUTY:
      return (
        <svg viewBox="0 0 24 24" className={`${className} text-sky-300`} fill="currentColor">
          <path d="M12 2L4 5.5v6.2c0 5 3.4 9.6 8 10.8 4.6-1.2 8-5.8 8-10.8V5.5L12 2zm0 4.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L12 6.5z" />
        </svg>
      );
    case ROLES.OUTLAW:
      return (
        <svg viewBox="0 0 24 24" className={`${className} text-red-400`} fill="currentColor">
          <path d="M12 2c-4.4 0-8 3.1-8 7 0 2.5 1.4 4.7 3.5 5.9V18h9v-3.1C18.6 13.7 20 11.5 20 9c0-3.9-3.6-7-8-7zm-3 8.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm6 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zM9 20h6v2H9v-2z" />
        </svg>
      );
    case ROLES.RENEGADE:
      return (
        <svg viewBox="0 0 24 24" className={`${className} text-purple-300`} fill="currentColor">
          <path d="M12 2l3 6.5L22 9l-5 4.8L18.5 21 12 17.3 5.5 21 7 13.8 2 9l7-.5L12 2zm0 5.5l-1.5 3.5 1.5 5.5 1.5-5.5L12 7.5z" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={`${className} text-amber-200/70`} fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.5a2.5 2.5 0 015 0c0 1.8-2.5 2-2.5 3.8M12 17h.01" strokeLinecap="round" />
        </svg>
      );
  }
}

export function CardArtIcon({ cardName, className = 'w-9 h-9' }) {
  switch (cardName) {
    case CARD_NAMES.BANG:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M10 30l18-16 6 5-14 13-3 5-5-2 1-4-3-1z" fill="#5c2810" stroke="#2c1205" strokeWidth="2" />
          <path d="M31 11l6-5M36 14l7-2M34 19l6 4" stroke="#b91c1c" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="33" cy="14" r="3" fill="#f59e0b" />
        </svg>
      );
    case CARD_NAMES.MISSED:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M8 29c8-2 14-8 20-16" stroke="#475569" strokeWidth="2.5" strokeDasharray="4 3" strokeLinecap="round" />
          <path d="M29 10l9 2-4 8-5-10z" fill="#b45309" stroke="#451a03" strokeWidth="1.5" />
          <path d="M13 33c6-5 15-4 22 2" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case CARD_NAMES.BEER:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="14" y="16" width="16" height="22" rx="3" fill="#d97706" stroke="#451a03" strokeWidth="2" />
          <path d="M30 20h5a3 3 0 013 3v7a3 3 0 01-3 3h-5" stroke="#451a03" strokeWidth="2.5" />
          <path d="M13 16c0-4 4-6 7-5 2-3 8-3 10 1 3 0 4 2 2 4H13z" fill="#fef3c7" stroke="#78350f" strokeWidth="1.5" />
        </svg>
      );
    case CARD_NAMES.PANIC:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M12 34c4-9 11-16 21-20" stroke="#7c2d12" strokeWidth="3" strokeLinecap="round" />
          <rect x="27" y="10" width="11" height="15" rx="2" fill="#f5e6c8" stroke="#451a03" strokeWidth="2" />
          <circle cx="15" cy="31" r="4" fill="#b45309" />
        </svg>
      );
    case CARD_NAMES.CAT_BALOU:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="22" cy="28" r="10" fill="#292524" stroke="#0c0a09" strokeWidth="2" />
          <path d="M26 19c2-5 6-7 10-7" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M37 9l3 3m0-3l-3 3" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M18 28h8m-4-4v8" stroke="#ef4444" strokeWidth="2" />
        </svg>
      );
    case CARD_NAMES.DUEL:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M10 34l14-18 4 3-11 15H10z" fill="#78350f" stroke="#2c1205" strokeWidth="1.8" />
          <path d="M38 34L24 16l-4 3 11 15h7z" fill="#57534e" stroke="#1c1917" strokeWidth="1.8" />
          <circle cx="24" cy="14" r="3.5" fill="#dc2626" />
        </svg>
      );
    case CARD_NAMES.INDIANS:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M15 36C11 26 11 20 15 10" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <line x1="15" y1="10" x2="15" y2="36" stroke="#a8a29e" strokeWidth="1.2" />
          <line x1="12" y1="23" x2="36" y2="23" stroke="#451a03" strokeWidth="2.5" />
          <path d="M32 18l7 5-7 5v-10z" fill="#991b1b" />
        </svg>
      );
    case CARD_NAMES.GENERAL_STORE:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="9" y="18" width="30" height="20" fill="#d97706" stroke="#451a03" strokeWidth="2" />
          <path d="M7 18l4-8h26l4 8H7z" fill="#991b1b" stroke="#451a03" strokeWidth="2" />
          <rect x="19" y="25" width="10" height="13" fill="#fef3c7" stroke="#451a03" strokeWidth="1.5" />
        </svg>
      );
    case CARD_NAMES.STAGECOACH:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="12" y="14" width="24" height="14" rx="3" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          <circle cx="16" cy="33" r="6" stroke="#451a03" strokeWidth="2.5" fill="#d6b37d" />
          <circle cx="32" cy="33" r="6" stroke="#451a03" strokeWidth="2.5" fill="#d6b37d" />
          <rect x="17" y="17" width="14" height="6" fill="#fef3c7" />
        </svg>
      );
    case CARD_NAMES.GATLING:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="8" y="18" width="24" height="10" rx="2" fill="#44403c" stroke="#1c1917" strokeWidth="2" />
          <line x1="32" y1="20" x2="42" y2="20" stroke="#1c1917" strokeWidth="2" />
          <line x1="32" y1="23" x2="43" y2="23" stroke="#dc2626" strokeWidth="2" />
          <line x1="32" y1="26" x2="42" y2="26" stroke="#1c1917" strokeWidth="2" />
          <circle cx="18" cy="32" r="5" stroke="#451a03" strokeWidth="2.5" />
        </svg>
      );
    case CARD_NAMES.SALOON:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="10" y="14" width="12" height="22" rx="1.5" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          <rect x="26" y="14" width="12" height="22" rx="1.5" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          <path d="M10 10h28" stroke="#d97706" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case CARD_NAMES.WELLS_FARGO:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M10 34l5-10h18l5 10H10z" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
          <path d="M15 24l4-9h10l4 9H15z" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
        </svg>
      );
    case CARD_NAMES.VOLCANIC:
    case CARD_NAMES.SCHOFIELD:
    case CARD_NAMES.REMINGTON:
    case CARD_NAMES.REV_CARABINE:
    case CARD_NAMES.WINCHESTER: {
      const isRifle = [
        CARD_NAMES.REMINGTON,
        CARD_NAMES.REV_CARABINE,
        CARD_NAMES.WINCHESTER,
      ].includes(cardName);
      return isRifle ? (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M6 31l12-4 24-12 2 3-23 13-11 6-4-6z" fill="#44403c" stroke="#1c1917" strokeWidth="2" />
          <path d="M6 31l11-4 4 5-11 5-4-6z" fill="#92400e" />
        </svg>
      ) : (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M12 26h18v-5H12l-3 12h6l2-7z" fill="#44403c" stroke="#1c1917" strokeWidth="2" />
          <line x1="30" y1="23" x2="40" y2="23" stroke="#1c1917" strokeWidth="3" strokeLinecap="round" />
          <circle cx="21" cy="23" r="3" fill="#b45309" />
        </svg>
      );
    }
    case CARD_NAMES.BARREL:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <ellipse cx="24" cy="24" rx="11" ry="15" fill="#92400e" stroke="#451a03" strokeWidth="2" />
          <path d="M14 17h20M14 31h20" stroke="#44403c" strokeWidth="2.5" />
          <line x1="24" y1="9" x2="24" y2="39" stroke="#78350f" strokeWidth="1.5" />
        </svg>
      );
    case CARD_NAMES.MUSTANG:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path
            d="M14 35c2-8 6-13 11-16l2-7 5 4 5 2-3 5-5 1c-2 4 0 8 3 11H14z"
            fill="#78350f"
            stroke="#2c1205"
            strokeWidth="2"
          />
        </svg>
      );
    case CARD_NAMES.SCOPE:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="12" stroke="#1d4ed8" strokeWidth="2.5" fill="rgba(59,130,246,0.12)" />
          <line x1="24" y1="8" x2="24" y2="40" stroke="#1e3a8a" strokeWidth="1.8" />
          <line x1="8" y1="24" x2="40" y2="24" stroke="#1e3a8a" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="3" fill="#dc2626" />
        </svg>
      );
    case CARD_NAMES.JAIL:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="11" y="10" width="26" height="28" rx="2" stroke="#334155" strokeWidth="2.5" fill="rgba(15,23,42,0.1)" />
          <line x1="17" y1="10" x2="17" y2="38" stroke="#334155" strokeWidth="2.5" />
          <line x1="24" y1="10" x2="24" y2="38" stroke="#334155" strokeWidth="2.5" />
          <line x1="31" y1="10" x2="31" y2="38" stroke="#334155" strokeWidth="2.5" />
        </svg>
      );
    case CARD_NAMES.DYNAMITE:
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="13" y="16" width="6" height="22" rx="1.5" fill="#dc2626" stroke="#450a0a" strokeWidth="1.5" />
          <rect x="21" y="16" width="6" height="22" rx="1.5" fill="#b91c1c" stroke="#450a0a" strokeWidth="1.5" />
          <rect x="29" y="16" width="6" height="22" rx="1.5" fill="#dc2626" stroke="#450a0a" strokeWidth="1.5" />
          <rect x="12" y="24" width="24" height="4" fill="#1c1917" />
          <path d="M24 16c0-5 5-7 9-7" stroke="#78350f" strokeWidth="2" />
          <circle cx="34" cy="9" r="3.5" fill="#f59e0b" />
        </svg>
      );
    default:
      return null;
  }
}
